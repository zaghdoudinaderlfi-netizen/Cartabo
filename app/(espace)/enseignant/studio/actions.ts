"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { archiverCours, creerCours, dupliquerCours, enregistrerCours, publierCours } from "@/lib/studio/cours";
import { MODELES } from "@/lib/studio/modeles";
import { schemaEnregistrement, schemaNouveauCours, type ErreurStudio } from "@/lib/studio/regles";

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

export async function publierCoursAction(coursId: unknown): Promise<{ ok: true; numero: number } | { ok: false; erreur: ErreurStudio }> {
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
