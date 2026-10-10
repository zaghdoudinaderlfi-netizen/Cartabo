"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { enregistrerEvaluation, enregistrerGrille, nouvelIdDeCritere, retirerEvaluation, supprimerGrille } from "@/lib/oral";
import { formaterNote } from "@/lib/notes-regles";
import { lireCommentaire, lireGrille, type ErreurOral } from "@/lib/oral-regles";

// Actions du suivi de l'oral, réservées à l'enseignant. Chacune repasse par
// la garde (rôle, compte non démo) et ne transmet à lib/oral.ts que
// l'établissement et l'identifiant du compte connecté.

const identifiant = (formData: FormData, champ: string) => {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
};

async function contexte() {
  const t = await getTranslations("oral");
  const refus = (erreur: ErreurOral) => ({ ok: false as const, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  return { t, refus, acces };
}

const adresseGrilles = (matiereId: string) => `/enseignant/matieres/${encodeURIComponent(matiereId)}/oral`;

/** Écrit une grille, ou modifie celle du champ « id ». */
export async function enregistrerGrilleAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const matiereId = identifiant(formData, "matiereId");
  if (!matiereId) return refus("formulaire");
  const [ids, noms, poids] = ["critereId", "critereNom", "criterePoids"].map((champ) => formData.getAll(champ));
  if (ids.length !== noms.length || poids.length !== noms.length) return refus("formulaire");
  const lecture = lireGrille({ titre: formData.get("titre"), consigne: formData.get("consigne"), criteres: noms.map((nom, i) => ({ id: ids[i], nom, poids: poids[i] })) }, nouvelIdDeCritere);
  if ("erreur" in lecture) return refus(lecture.erreur);
  const classeIds = formData.getAll("classeId").filter((v): v is string => typeof v === "string" && v !== "");
  const id = identifiant(formData, "id");
  const resultat = await enregistrerGrille(etablissementDe(acces), acces.id, { ...lecture.grille, id, matiereId, classeIds });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  if (!id) redirect(`${adresseGrilles(matiereId)}/${resultat.grilleId}`);
  return { ok: true, message: t("grille.modifiee") };
}

/** Supprime une grille, puis ramène à la liste des grilles de la matière. */
export async function supprimerGrilleAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  const matiereId = identifiant(formData, "matiereId");
  if (!id || !matiereId) return refus("formulaire");
  const resultat = await supprimerGrille(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  redirect(adresseGrilles(matiereId));
}

/** Enregistre l'oral d'un élève : en brouillon, ou publié (bouton « publier »). */
export async function enregistrerEvaluationOraleAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const grilleId = identifiant(formData, "grilleId");
  const eleveId = identifiant(formData, "eleveId");
  if (!grilleId || !eleveId) return refus("formulaire");
  const lecture = lireCommentaire(formData.get("commentaire"));
  if ("erreur" in lecture) return refus(lecture.erreur);
  // Champs « niveau-<critère> » : lib/oral.ts ne garde que ceux de la grille.
  const valeurs: Record<string, unknown> = {};
  for (const [champ, valeur] of formData.entries()) if (champ.startsWith("niveau-")) valeurs[champ.slice("niveau-".length)] = valeur;
  const publier = formData.get("publier") === "oui";
  const resultat = await enregistrerEvaluation(etablissementDe(acces), acces.id, grilleId, eleveId, valeurs, lecture.commentaire, publier);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: resultat.note === null ? t("evaluation.brouillonOk") : t("evaluation.publieeOk", { note: formaterNote(resultat.note) }) };
}

/** Retire l'oral d'un élève, puis ramène à la grille. */
export async function retirerEvaluationOraleAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const grilleId = identifiant(formData, "grilleId");
  const eleveId = identifiant(formData, "eleveId");
  const matiereId = identifiant(formData, "matiereId");
  if (!grilleId || !eleveId || !matiereId) return refus("formulaire");
  const resultat = await retirerEvaluation(etablissementDe(acces), acces.id, grilleId, eleveId);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  redirect(`${adresseGrilles(matiereId)}/${encodeURIComponent(grilleId)}`);
}
