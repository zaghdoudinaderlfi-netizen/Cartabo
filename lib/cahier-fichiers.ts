import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { adresseDEnvoi, adressesDeLecture, retirerDuStockage, tailleDansLeStockage } from "./cours-stockage";
import { TAILLE_MAX_FICHIER, TYPES_DE_FICHIER, avecNomDeTelechargement, type ErreurCours, type FichierSaisi } from "./cours-regles";
import { extensionDe } from "./fichiers";
import type { RoleCartabo } from "./roles";

// Pièces jointes du cahier de textes : même mécanisme que les fichiers de leçon
// (lib/cours-fichiers.ts) — adresse d'envoi signée, dépôt direct dans le
// stockage privé, relecture avant l'enregistrement, téléchargement par une
// adresse signée d'une minute. Le cahier appartient à toutes les formules :
// aucune condition de formule ici.
//
// Règles vérifiées par tests/cahier-fichiers-acces.test.ts : seul un enseignant
// qui donne ce cours (classe et matière de la séance) joint ou retire ; le
// fichier se télécharge par lui, par un élève de la classe, par le parent d'un
// tel élève et par la direction de l'établissement.

type Refus = { ok: false; erreur: ErreurCours };
const echec = (erreur: ErreurCours): Refus => ({ ok: false, erreur });

/** Pièces jointes qu'une séance peut porter. */
export const FICHIERS_MAX_SEANCE = 5;
const VALIDITE_TELECHARGEMENT_S = 60;

/** Dossier d'une séance dans le stockage. */
export const dossierDeLaSeance = (etablissementId: string, seanceId: string) => `${etablissementId}/cahier/${seanceId}/`;

/** Vrai si ce chemin est bien un fichier du dossier de la séance (un identifiant et une extension connue, rien d'autre). */
export function cheminDeLaSeance(chemin: unknown, etablissementId: string, seanceId: string): chemin is string {
  if (typeof chemin !== "string") return false;
  const dossier = dossierDeLaSeance(etablissementId, seanceId);
  if (!chemin.startsWith(dossier)) return false;
  const [identifiant, extension, ...reste] = chemin.slice(dossier.length).split(".");
  return reste.length === 0 && /^[0-9a-f-]{36}$/.test(identifiant) && extension in TYPES_DE_FICHIER;
}

/** Une séance d'un cours que l'enseignant donne (même classe, même matière), avec le nombre de ses pièces jointes. */
async function saSeance(etablissementId: string, enseignantId: string, seanceId: string) {
  const seance = await prisma.seance.findFirst({ where: { id: seanceId, etablissementId }, select: { id: true, classeId: true, matiereId: true, _count: { select: { fichiers: true } } } });
  if (!seance) return null;
  const enseignement = await prisma.enseignement.findFirst({ where: { classeId: seance.classeId, matiereId: seance.matiereId, enseignantId, classe: { etablissementId } }, select: { id: true } });
  return enseignement ? seance : null;
}

/** Adresse d'envoi signée pour déposer une pièce jointe dans le dossier d'une séance de l'enseignant. */
export async function preparerEnvoiSeance(etablissementId: string, enseignantId: string, seanceId: string, fichier: FichierSaisi): Promise<{ ok: true; adresse: string; chemin: string; type: string } | Refus> {
  const seance = await saSeance(etablissementId, enseignantId, seanceId);
  if (!seance) return echec("introuvable");
  if (seance._count.fichiers >= FICHIERS_MAX_SEANCE) return echec("fichierTrop");
  try {
    const chemin = `${dossierDeLaSeance(etablissementId, seance.id)}${randomUUID()}.${fichier.extension}`;
    return { ok: true, adresse: await adresseDEnvoi(chemin), chemin, type: fichier.type };
  } catch (e) {
    console.error("[cahier] envoi de fichier :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/** Enregistre une pièce jointe que l'enseignant vient de déposer : le chemin doit être dans le dossier de SA séance, la taille est relue dans le stockage. */
export async function enregistrerFichierSeance(etablissementId: string, enseignantId: string, seanceId: string, chemin: unknown, nom: string): Promise<{ ok: true } | Refus> {
  const seance = await saSeance(etablissementId, enseignantId, seanceId);
  if (!seance) return echec("introuvable");
  if (seance._count.fichiers >= FICHIERS_MAX_SEANCE) return echec("fichierTrop");
  if (!cheminDeLaSeance(chemin, etablissementId, seance.id)) return echec("formulaire");
  if (await prisma.fichierSeance.findUnique({ where: { chemin }, select: { id: true } })) return echec("formulaire");
  try {
    const taille = await tailleDansLeStockage(chemin);
    if (taille === null) return echec("introuvable");
    if (taille <= 0 || taille > TAILLE_MAX_FICHIER) {
      await retirerDuStockage([chemin]);
      return echec("fichierTaille");
    }
    await prisma.fichierSeance.create({ data: { etablissementId, seanceId: seance.id, nom, chemin, type: TYPES_DE_FICHIER[extensionDe(chemin)], taille } });
    return { ok: true };
  } catch (e) {
    console.error("[cahier] enregistrement de fichier :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/** Retire une pièce jointe d'une séance d'un cours que l'enseignant donne. */
export async function supprimerFichierSeance(etablissementId: string, enseignantId: string, fichierId: string): Promise<{ ok: true } | Refus> {
  const fichier = await prisma.fichierSeance.findFirst({ where: { id: fichierId, etablissementId }, select: { id: true, chemin: true, seanceId: true } });
  if (!fichier || !(await saSeance(etablissementId, enseignantId, fichier.seanceId))) return echec("introuvable");
  await prisma.fichierSeance.delete({ where: { id: fichier.id } });
  await retirerDuStockage([fichier.chemin]);
  return { ok: true };
}

/** Chemins des pièces jointes d'une séance, pour les retirer du stockage quand elle est supprimée. */
export async function cheminsDeLaSeance(etablissementId: string, seanceId: string): Promise<string[]> {
  return (await prisma.fichierSeance.findMany({ where: { etablissementId, seanceId }, select: { chemin: true } })).map((f) => f.chemin);
}

/** La pièce jointe, si ce compte a le droit de la télécharger. Null sinon. */
export async function fichierDeSeancePour(etablissementId: string, compte: { id: string; role: RoleCartabo }, fichierId: string): Promise<{ chemin: string; nom: string } | null> {
  const fichier = await prisma.fichierSeance.findFirst({ where: { id: fichierId, etablissementId, seance: { etablissementId } }, select: { chemin: true, nom: true, seance: { select: { classeId: true, matiereId: true } } } });
  if (!fichier) return null;
  const { classeId, matiereId } = fichier.seance;
  const resultat = { chemin: fichier.chemin, nom: fichier.nom };
  if (compte.role === "DIRECTION") return (await prisma.user.findFirst({ where: { id: compte.id, etablissementId, role: "DIRECTION" }, select: { id: true } })) ? resultat : null;
  if (compte.role === "ENSEIGNANT") return (await prisma.enseignement.findFirst({ where: { classeId, matiereId, enseignantId: compte.id, classe: { etablissementId } }, select: { id: true } })) ? resultat : null;
  if (compte.role === "ELEVE") return (await prisma.user.findFirst({ where: { id: compte.id, etablissementId, role: "ELEVE", classeId }, select: { id: true } })) ? resultat : null;
  if (compte.role === "PARENT") return (await prisma.lienParentEleve.findFirst({ where: { parentId: compte.id, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE", classeId } }, select: { id: true } })) ? resultat : null;
  return null;
}

/** Adresse de téléchargement signée, de courte durée, si ce compte a le droit de lire la pièce jointe. */
export async function adresseDeLaPieceJointe(etablissementId: string, compte: { id: string; role: RoleCartabo }, fichierId: string): Promise<string | null | "stockage"> {
  const fichier = await fichierDeSeancePour(etablissementId, compte, fichierId);
  if (!fichier) return null;
  const [adresse] = await adressesDeLecture([fichier.chemin], VALIDITE_TELECHARGEMENT_S);
  return adresse ? avecNomDeTelechargement(adresse, fichier.nom) : "stockage";
}
