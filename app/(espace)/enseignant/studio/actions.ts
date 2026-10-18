"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe, exigerRole } from "@/lib/acces";
import { pagesDeLEtablissement } from "@/lib/cours-html/bibliotheque";
import type { EtatAction } from "@/components/structure/formulaire-action";
import type { ProblemePublication } from "@/lib/studio/blocs/registre";
import { ajouterBlocs, archiverCours, creerCours, dupliquerCours, enregistrerCours, publierCours, reglerCoEditeur, reglerPartage, restaurerVersion } from "@/lib/studio/cours";
import { MODELES } from "@/lib/studio/modeles";
import { schemaEnregistrement, schemaNouveauCours, type ErreurStudio } from "@/lib/studio/regles";
import { schemaContenu } from "@/lib/studio/types";
import { confirmerMedia, preparerEnvoiMedia, type ErreurMedia } from "@/lib/studio/medias-serveur";
import { schemaEnvoiMedia } from "@/lib/studio/medias";
import { convertirEnCours, preparerImport, type ErreurImport } from "@/lib/studio/import-ia";
import { schemaImport } from "@/lib/studio/import-ia-regles";

// Actions du studio de création de cours, réservées à l'enseignant. Chacune
// repasse par la garde (rôle, compte non démo), valide ce qu'elle reçoit (Zod)
// et ne transmet à lib/studio/cours.ts que l'établissement et l'identifiant du
// compte connecté.

const texte = (formData: FormData, champ: string) => {
  const v = formData.get(champ);
  return typeof v === "string" ? v : "";
};

/** Nouveau cours (vide ou depuis un modèle) : ouvre le studio. */
export async function creerCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("studio");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const modele = texte(formData, "modele");
  const lecture = schemaNouveauCours.safeParse({
    matiereId: texte(formData, "matiereId"),
    niveauId: texte(formData, "niveauId") || null,
    titre: texte(formData, "titre"),
    langue: texte(formData, "langue") === "AR" ? "AR" : "FR",
    modele: modele || null,
  });
  if (!lecture.success) return { ok: false, message: t("erreurs.formulaire") };
  const choisi = MODELES.find((m) => m === lecture.data.modele) ?? null;
  const resultat = await creerCours(etablissementDe(acces), acces.id, { ...lecture.data, modele: choisi }, (locale) => getTranslations({ locale, namespace: "studio.modeles" }));
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };
  redirect(`/enseignant/studio/${resultat.valeur.id}`);
}

/** « Importer mes documents » : le cours vide est créé d'abord (les fichiers s'envoient dans son dossier), sans ouvrir le studio. */
export async function creerCoursImporteAction(donnees: unknown): Promise<{ ok: true; id: string } | { ok: false; erreur: ErreurStudio }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = schemaNouveauCours.safeParse({ ...(typeof donnees === "object" && donnees ? donnees : {}), modele: null });
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const resultat = await creerCours(etablissementDe(acces), acces.id, { ...lecture.data, modele: null }, (locale) => getTranslations({ locale, namespace: "studio.modeles" }));
  return resultat.ok ? { ok: true, id: resultat.valeur.id } : resultat;
}

/** « Importer mes documents » : les blocs faits à partir des fichiers déposés, ajoutés à la fin du cours. */
export async function ajouterBlocsImportesAction(coursId: unknown, blocs: unknown): Promise<{ ok: true } | { ok: false; erreur: ErreurStudio }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = schemaContenu.safeParse(blocs);
  if (typeof coursId !== "string" || !coursId || !lecture.success) return { ok: false, erreur: "formulaire" };
  const resultat = await ajouterBlocs(etablissementDe(acces), acces.id, coursId, lecture.data);
  if (resultat.ok) revalidatePath("/enseignant/studio");
  return resultat.ok ? { ok: true } : resultat;
}

export type ResultatEnregistrement = { ok: true; enregistreLe: string } | { ok: false; erreur: ErreurStudio };

/** Enregistrement automatique du studio (appelé 1,5 s après la dernière modification). */
export async function enregistrerCoursAction(donnees: unknown): Promise<ResultatEnregistrement> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = schemaEnregistrement.safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const resultat = await enregistrerCours(etablissementDe(acces), acces.id, lecture.data);
  return resultat.ok ? { ok: true, enregistreLe: resultat.valeur.enregistreLe } : resultat;
}

export async function publierCoursAction(coursId: unknown): Promise<{ ok: true; numero: number } | { ok: false; erreur: ErreurStudio; probleme?: ProblemePublication }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  if (typeof coursId !== "string" || !coursId) return { ok: false, erreur: "formulaire" };
  const resultat = await publierCours(etablissementDe(acces), acces.id, coursId);
  if (resultat.ok) revalidatePath("/enseignant/studio");
  return resultat.ok ? { ok: true, numero: resultat.valeur.numero } : resultat;
}

export async function dupliquerCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("studio");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const resultat = await dupliquerCours(etablissementDe(acces), acces.id, texte(formData, "id"), t("copie"));
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };
  revalidatePath("/enseignant/studio");
  if (formData.get("ouvrir") === "1") redirect(`/enseignant/studio/${resultat.valeur.id}`);
  return { ok: true, message: t("succes.duplique") };
}

export async function archiverCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("studio");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const archive = formData.get("archive") === "1";
  const resultat = await archiverCours(etablissementDe(acces), acces.id, texte(formData, "id"), archive);
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };
  revalidatePath("/enseignant/studio");
  return { ok: true, message: t(archive ? "succes.archive" : "succes.desarchive") };
}

type ErreurEnvoi = ErreurMedia | "acces" | "formulaire";

/** Image ou vidéo d'un cours : adresse d'envoi signée, le fichier part directement vers le stockage. */
export async function preparerMediaAction(donnees: unknown): Promise<{ ok: true; adresse: string; chemin: string; type: string } | { ok: false; erreur: ErreurEnvoi }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = schemaEnvoiMedia.safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const { coursId, sorte, nom, taille } = lecture.data;
  return preparerEnvoiMedia(etablissementDe(acces), acces.id, coursId, sorte, nom, taille);
}

/** Fichier déposé : vérifié, puis son adresse de lecture pour l'afficher dans le studio. */
export async function confirmerMediaAction(coursId: unknown, sorte: unknown, chemin: unknown): Promise<{ ok: true; chemin: string; adresse: string } | { ok: false; erreur: ErreurEnvoi }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  if (typeof coursId !== "string" || (sorte !== "image" && sorte !== "video" && sorte !== "html")) return { ok: false, erreur: "formulaire" };
  return confirmerMedia(etablissementDe(acces), acces.id, coursId, sorte, chemin);
}

type ErreurConversion = ErreurImport | "acces" | "formulaire";

/** Conversion par l'IA, étape 1 : adresse d'envoi signée pour le fichier de l'enseignant. */
export async function preparerImportAction(donnees: unknown): Promise<{ ok: true; adresse: string; chemin: string; type: string } | { ok: false; erreur: ErreurConversion }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = z.object({ matiereId: z.string().min(1).max(64), nom: z.string().min(1).max(200), taille: z.number().int().min(1) }).safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const { matiereId, nom, taille } = lecture.data;
  return preparerImport(etablissementDe(acces), acces.id, matiereId, nom, taille);
}

/** Conversion par l'IA, étape 2 : Claude lit le fichier déposé et en fait un cours du studio (brouillon). */
export async function convertirCoursAction(donnees: unknown): Promise<{ ok: true; id: string; ecartes: number } | { ok: false; erreur: ErreurConversion }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = schemaImport.safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const resultat = await convertirEnCours(etablissementDe(acces), acces.id, lecture.data);
  if (resultat.ok) revalidatePath("/enseignant/studio");
  return resultat;
}

/** Restaure une version publiée dans le brouillon du cours. */
export async function restaurerVersionAction(coursId: unknown, versionId: unknown): Promise<{ ok: true } | { ok: false; erreur: ErreurStudio }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  if (typeof coursId !== "string" || typeof versionId !== "string" || !coursId || !versionId) return { ok: false, erreur: "formulaire" };
  const resultat = await restaurerVersion(etablissementDe(acces), acces.id, coursId, versionId);
  return resultat.ok ? { ok: true } : resultat;
}

/** Partage avec l'établissement et statut de modèle (propriétaire du cours). */
export async function reglerPartageAction(donnees: unknown): Promise<{ ok: true } | { ok: false; erreur: ErreurStudio }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = z.object({ coursId: z.string().min(1).max(64), partage: z.enum(["PRIVE", "ETABLISSEMENT"]), estModele: z.boolean() }).safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const { coursId, ...r } = lecture.data;
  const resultat = await reglerPartage(etablissementDe(acces), acces.id, coursId, r);
  if (resultat.ok) revalidatePath("/enseignant/studio");
  return resultat.ok ? { ok: true } : resultat;
}

/** Inviter un collègue à co-éditer le cours, ou retirer l'invitation (propriétaire du cours). */
export async function reglerCoEditeurAction(donnees: unknown): Promise<{ ok: true } | { ok: false; erreur: ErreurStudio }> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = z.object({ coursId: z.string().min(1).max(64), collegueId: z.string().min(1).max(64), inviter: z.boolean() }).safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const { coursId, collegueId, inviter } = lecture.data;
  const resultat = await reglerCoEditeur(etablissementDe(acces), acces.id, coursId, collegueId, inviter);
  return resultat.ok ? { ok: true } : resultat;
}

/** Pages de la bibliothèque officielle ouvertes à l'établissement (choix dans le bloc « Page de la bibliothèque »). */
export async function pagesBibliothequeAction(): Promise<{ id: string; titreFr: string | null; titreAr: string | null; fr: boolean; ar: boolean }[]> {
  const acces = await exigerRole("ENSEIGNANT");
  const pages = await pagesDeLEtablissement(etablissementDe(acces));
  return pages.map((p) => ({ id: p.id, titreFr: p.titreFr, titreAr: p.titreAr, fr: !!p.fr, ar: !!p.ar }));
}
