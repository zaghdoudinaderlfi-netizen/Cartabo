"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { annoterRendu, creerFiche, enregistrerPages, enregistrerReglages, enregistrerZones, preparerPage, publierFiche, supprimerFiche } from "@/lib/fiches-interactives";
import { lireFiche, type ErreurFiche } from "@/lib/fiches-interactives-regles";

// Actions des documents interactifs, réservées à l'enseignant. Chacune repasse
// par la garde (rôle, compte non démo) et ne transmet à lib/fiches-interactives.ts
// que l'établissement et l'identifiant du compte connecté.

const identifiant = (formData: FormData, champ: string) => {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
};
const texte = (valeur: unknown) => (typeof valeur === "string" && valeur ? valeur : null);

async function contexte() {
  const t = await getTranslations("fiches");
  const refus = (erreur: ErreurFiche) => ({ ok: false as const, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  return { t, refus, acces };
}

type Echec = { ok: false; message: string };

/** Crée un document à partir de ce que le navigateur a lu du fichier de l'enseignant (texte pour un Word ou du HTML ; rien encore pour un PDF ou des images, dont les pages suivent). */
export async function creerFicheAction(saisie: { matiereId: string; titre: string; consigne: string; classeIds: string[]; source: "HTML" | "PAGES"; html: string }): Promise<{ ok: true; ficheId: string } | Echec> {
  const { refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const matiereId = texte(saisie?.matiereId);
  if (!matiereId || (saisie.source !== "HTML" && saisie.source !== "PAGES") || typeof saisie.html !== "string" || !Array.isArray(saisie.classeIds)) return refus("formulaire");
  const lecture = lireFiche({ titre: saisie.titre, consigne: saisie.consigne });
  if ("erreur" in lecture) return refus(lecture.erreur);
  const resultat = await creerFiche(etablissementDe(acces), acces.id, { ...lecture.fiche, matiereId, classeIds: saisie.classeIds.filter((c): c is string => typeof c === "string" && c !== ""), source: saisie.source, html: saisie.source === "HTML" ? saisie.html : "" });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return resultat;
}

/** Adresse signée où déposer une image de page. */
export async function preparerPageAction(ficheId: string): Promise<{ ok: true; adresse: string; chemin: string } | Echec> {
  const { refus, acces } = await contexte();
  if (!acces) return refus("acces");
  if (!texte(ficheId)) return refus("formulaire");
  const resultat = await preparerPage(etablissementDe(acces), acces.id, ficheId);
  return resultat.ok ? resultat : refus(resultat.erreur);
}

/** Enregistre les images de page déposées, après les avoir relues dans le stockage. */
export async function enregistrerPagesAction(ficheId: string, pages: { chemin: string; largeur: number; hauteur: number }[]): Promise<{ ok: boolean; message: string }> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  if (!texte(ficheId)) return refus("formulaire");
  const resultat = await enregistrerPages(etablissementDe(acces), acces.id, ficheId, pages);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("editeur.pagesEnregistrees") };
}

/** Enregistre les zones posées dans l'éditeur. */
export async function enregistrerZonesAction(ficheId: string, zones: unknown): Promise<{ ok: boolean; message: string }> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  if (!texte(ficheId)) return refus("formulaire");
  const resultat = await enregistrerZones(etablissementDe(acces), acces.id, ficheId, zones);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("editeur.enregistre") };
}

/** Modifie le titre, la consigne et les classes du document du champ « id ». */
export async function enregistrerReglagesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const lecture = lireFiche({ titre: formData.get("titre"), consigne: formData.get("consigne") });
  if ("erreur" in lecture) return refus(lecture.erreur);
  const classeIds = formData.getAll("classeId").filter((v): v is string => typeof v === "string" && v !== "");
  const resultat = await enregistrerReglages(etablissementDe(acces), acces.id, { ...lecture.fiche, id, classeIds });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("fiche.modifiee") };
}

/** Publie un document (champ « publie » à « oui »), ou le repasse en brouillon. */
export async function publierFicheAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const publie = formData.get("publie") === "oui";
  const resultat = await publierFiche(etablissementDe(acces), acces.id, id, publie);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(publie ? "fiche.publieeOk" : "fiche.depublieeOk") };
}

/** Supprime un document, puis ramène à la liste des documents de la matière. */
export async function supprimerFicheAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  const matiereId = identifiant(formData, "matiereId");
  if (!id || !matiereId) return refus("formulaire");
  const resultat = await supprimerFiche(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  redirect(`/enseignant/matieres/${encodeURIComponent(matiereId)}/fiches`);
}

/** Laisse un mot sur le compte rendu d'un élève, ou le lui rouvre (champ « rouvrir »). */
export async function annoterRenduAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const ficheId = identifiant(formData, "ficheId");
  const eleveId = identifiant(formData, "eleveId");
  if (!ficheId || !eleveId) return refus("formulaire");
  const rouvrir = formData.get("rouvrir") === "oui";
  const commentaire = formData.get("commentaire");
  if (!rouvrir && typeof commentaire !== "string") return refus("formulaire");
  const resultat = await annoterRendu(etablissementDe(acces), acces.id, ficheId, eleveId, rouvrir ? { rouvrir: true } : { commentaire: String(commentaire).replace(/\r\n?/g, "\n").trim() });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(rouvrir ? "rendus.rouvert" : "rendus.commentaireEnregistre") };
}
