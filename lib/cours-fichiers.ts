import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { assurerBucketPrive, supabaseAdmin } from "./supabase";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { leconPourLEleve, leconPourLeParent } from "./cours";
import { BUCKET_COURS, retirerDuStockage } from "./cours-stockage";
import { FICHIERS_MAX, TAILLE_MAX_FICHIER, TYPES_DE_FICHIER, avecNomDeTelechargement, cheminDeLaLecon, dossierDeLaLecon, type ErreurCours, type FichierSaisi } from "./cours-regles";
import { extensionDe } from "./fichiers";
import type { RoleCartabo } from "./roles";

// Fichiers joints aux leçons. Le fichier ne passe pas par le serveur de
// l'application (limité à 4,5 Mo par requête) : l'enseignant reçoit une adresse
// d'envoi signée, valable pour UN chemin, dépose le fichier directement dans le
// stockage, puis le fait enregistrer. Rien n'est enregistré sans relire le
// fichier réellement déposé.
//
// Règles vérifiées par tests/cours-fichiers-acces.test.ts : un enseignant ne
// joint et ne retire que sur SES leçons ; un fichier ne se télécharge que par
// son enseignant, ou par l'élève et le parent qui peuvent lire la leçon.

type Refus = { ok: false; erreur: ErreurCours };
const echec = (erreur: ErreurCours): Refus => ({ ok: false, erreur });
/** Durée de validité d'une adresse de téléchargement. */
const VALIDITE_TELECHARGEMENT_S = 60;

/** Une leçon de l'enseignant, avec le nombre de ses fichiers. Null hors formule, ou si ce n'est pas la sienne. */
async function saLecon(etablissementId: string, enseignantId: string, leconId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return "formule" as const;
  const lecon = await prisma.lecon.findFirst({ where: { id: leconId, etablissementId, chapitre: { etablissementId, enseignantId } }, select: { id: true, _count: { select: { fichiers: true } } } });
  return lecon ?? ("introuvable" as const);
}

/** Vérifie que l'enseignant peut joindre ce fichier à cette leçon, sans toucher au stockage. */
export async function peutJoindre(etablissementId: string, enseignantId: string, leconId: string): Promise<{ ok: true } | Refus> {
  const lecon = await saLecon(etablissementId, enseignantId, leconId);
  if (typeof lecon === "string") return echec(lecon);
  return lecon._count.fichiers >= FICHIERS_MAX ? echec("fichierTrop") : { ok: true };
}

/** Adresse d'envoi signée pour déposer un fichier dans le dossier d'une leçon de l'enseignant. */
export async function preparerEnvoi(etablissementId: string, enseignantId: string, leconId: string, fichier: FichierSaisi): Promise<{ ok: true; adresse: string; chemin: string; type: string } | Refus> {
  const droit = await peutJoindre(etablissementId, enseignantId, leconId);
  if (!droit.ok) return droit;
  try {
    await assurerBucketPrive(BUCKET_COURS);
    const chemin = `${dossierDeLaLecon(etablissementId, leconId)}${randomUUID()}.${fichier.extension}`;
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).createSignedUploadUrl(chemin);
    if (error || !data) throw error ?? new Error("adresse d'envoi absente");
    return { ok: true, adresse: data.signedUrl, chemin, type: fichier.type };
  } catch (e) {
    console.error("[cours] envoi de fichier :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/**
 * Enregistre un fichier que l'enseignant vient de déposer. Le chemin doit être
 * dans le dossier de SA leçon ; la taille est relue dans le stockage, et un
 * fichier trop gros ou absent n'est pas enregistré.
 */
export async function enregistrerFichier(etablissementId: string, enseignantId: string, leconId: string, chemin: unknown, nom: string): Promise<{ ok: true } | Refus> {
  const droit = await peutJoindre(etablissementId, enseignantId, leconId);
  if (!droit.ok) return droit;
  if (!cheminDeLaLecon(chemin, etablissementId, leconId)) return echec("formulaire");
  if (await prisma.fichierLecon.findUnique({ where: { chemin }, select: { id: true } })) return echec("formulaire");
  try {
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).info(chemin);
    if (error || !data) return echec("introuvable");
    const taille = data.size ?? 0;
    if (taille <= 0 || taille > TAILLE_MAX_FICHIER) {
      await retirerDuStockage([chemin]);
      return echec("fichierTaille");
    }
    await prisma.fichierLecon.create({ data: { etablissementId, leconId, nom, chemin, type: TYPES_DE_FICHIER[extensionDe(chemin)], taille } });
    return { ok: true };
  } catch (e) {
    console.error("[cours] enregistrement de fichier :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/** Retire un fichier d'une leçon de l'enseignant. */
export async function supprimerFichier(etablissementId: string, enseignantId: string, fichierId: string): Promise<{ ok: true } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fichier = await prisma.fichierLecon.findFirst({ where: { id: fichierId, etablissementId, lecon: { chapitre: { etablissementId, enseignantId } } }, select: { id: true, chemin: true } });
  if (!fichier) return echec("introuvable");
  await prisma.fichierLecon.delete({ where: { id: fichier.id } });
  await retirerDuStockage([fichier.chemin]);
  return { ok: true };
}

/**
 * Le fichier, si ce compte a le droit de le télécharger : l'enseignant de la
 * leçon, l'élève dont la classe peut la lire, le parent d'un tel élève. Null
 * pour tout autre compte, pour un brouillon, et hors formule.
 */
export async function fichierPour(etablissementId: string, compte: { id: string; role: RoleCartabo }, fichierId: string): Promise<{ chemin: string; nom: string } | null> {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const fichier = await prisma.fichierLecon.findFirst({
    where: { id: fichierId, etablissementId },
    select: { chemin: true, nom: true, leconId: true, lecon: { select: { chapitre: { select: { enseignantId: true, etablissementId: true } } } } },
  });
  if (!fichier) return null;
  const resultat = { chemin: fichier.chemin, nom: fichier.nom };
  if (compte.role === "ENSEIGNANT") return fichier.lecon.chapitre.enseignantId === compte.id && fichier.lecon.chapitre.etablissementId === etablissementId ? resultat : null;
  if (compte.role === "ELEVE") return (await leconPourLEleve(etablissementId, compte.id, fichier.leconId)) ? resultat : null;
  if (compte.role === "PARENT") return (await leconPourLeParent(etablissementId, compte.id, fichier.leconId)) ? resultat : null;
  return null;
}

/** Adresse de téléchargement signée, de courte durée, si ce compte a le droit de lire le fichier. */
export async function adresseDeTelechargement(etablissementId: string, compte: { id: string; role: RoleCartabo }, fichierId: string): Promise<string | null | "stockage"> {
  const fichier = await fichierPour(etablissementId, compte, fichierId);
  if (!fichier) return null;
  try {
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).createSignedUrl(fichier.chemin, VALIDITE_TELECHARGEMENT_S);
    if (error || !data) throw error ?? new Error("adresse absente");
    return avecNomDeTelechargement(data.signedUrl, fichier.nom);
  } catch (e) {
    console.error("[cours] téléchargement :", e instanceof Error ? e.message : e);
    return "stockage";
  }
}
