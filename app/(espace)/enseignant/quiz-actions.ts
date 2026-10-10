"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { deplacerQuestion, enregistrerQuestion, enregistrerQuiz, publierQuiz, supprimerQuestion, supprimerQuiz } from "@/lib/quiz";
import { lireQuestion, lireQuiz, type ErreurQuiz } from "@/lib/quiz-regles";

// Actions des quiz par matière, réservées à l'enseignant. Chacune repasse par
// la garde (rôle, compte non démo) et ne transmet à lib/quiz.ts que
// l'établissement et l'identifiant du compte connecté.

const identifiant = (formData: FormData, champ: string) => {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
};

async function contexte() {
  const t = await getTranslations("quiz");
  const refus = (erreur: ErreurQuiz): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  return { t, refus, acces };
}

/** Ajoute un quiz, ou modifie celui du champ « id ». Un quiz ajouté s'ouvre aussitôt, pour y écrire ses questions. */
export async function enregistrerQuizAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const matiereId = identifiant(formData, "matiereId");
  if (!matiereId) return refus("formulaire");
  const lecture = lireQuiz({ titre: formData.get("titre"), consigne: formData.get("consigne") });
  if ("erreur" in lecture) return refus(lecture.erreur);
  const classeIds = formData.getAll("classeId").filter((v): v is string => typeof v === "string" && v !== "");

  const id = identifiant(formData, "id");
  const resultat = await enregistrerQuiz(etablissementDe(acces), acces.id, { ...lecture.quiz, id, matiereId, classeIds });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  if (!id) redirect(`/enseignant/matieres/${encodeURIComponent(matiereId)}/quiz/${encodeURIComponent(resultat.quizId)}`);
  return { ok: true, message: t("quiz.modifie") };
}

/** Publie un quiz (champ « publie » à « oui »), ou le repasse en brouillon. */
export async function publierQuizAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const publie = formData.get("publie") === "oui";
  const resultat = await publierQuiz(etablissementDe(acces), acces.id, id, publie);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(publie ? "quiz.publieOk" : "quiz.depublieOk") };
}

/** Supprime un quiz, puis ramène à la liste des quiz de la matière. */
export async function supprimerQuizAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  const matiereId = identifiant(formData, "matiereId");
  if (!id || !matiereId) return refus("formulaire");
  const resultat = await supprimerQuiz(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  redirect(`/enseignant/matieres/${encodeURIComponent(matiereId)}/quiz`);
}

/** Ajoute une question au quiz du champ « quizId », ou modifie celle du champ « id ». */
export async function enregistrerQuestionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const quizId = identifiant(formData, "quizId");
  if (!quizId) return refus("formulaire");
  const lecture = lireQuestion({ enonce: formData.get("enonce"), choix: formData.getAll("choix"), bonneReponse: formData.get("bonneReponse"), explication: formData.get("explication") });
  if ("erreur" in lecture) return refus(lecture.erreur);

  const id = identifiant(formData, "id");
  const resultat = await enregistrerQuestion(etablissementDe(acces), acces.id, { ...lecture.question, id, quizId });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(id ? "question.modifiee" : "question.ajoutee") };
}

export async function supprimerQuestionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const resultat = await supprimerQuestion(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("question.supprimee") };
}

/** Monte ou descend d'un cran une question (champs « id » et « sens »). */
export async function deplacerQuestionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  const sens = formData.get("sens");
  if (!id || (sens !== "monter" && sens !== "descendre")) return refus("formulaire");
  const resultat = await deplacerQuestion(etablissementDe(acces), acces.id, id, sens);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("question.deplacee") };
}
