import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { quizAModifier } from "@/lib/quiz";
import { QUESTIONS_MAX } from "@/lib/quiz-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { ChampsQuestion, ChampsQuiz } from "@/components/quiz/champs-quiz";
import { deplacerQuestionAction, enregistrerQuestionAction, enregistrerQuizAction, publierQuizAction, supprimerQuestionAction, supprimerQuizAction } from "../../../../quiz-actions";

/** Un quiz de l'enseignant : ses questions, sa publication, ses réglages. Un quiz qui n'est pas le sien, ou d'une autre matière : introuvable. */
export default async function QuizEnseignantPage({ params }: { params: Promise<{ matiereId: string; quizId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, quizId }, t, langue] = await Promise.all([params, getTranslations("quiz"), getLocale()]);
  const quiz = await quizAModifier(etablissementDe(acces), acces.id, quizId);
  if (!quiz || quiz.matiere.id !== matiereId) notFound();
  const base = `${adresseMatiere(quiz.matiere.id)}/quiz`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={base} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retourListe", { matiere: nomLocalise(langue, quiz.matiere) })}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="page-title" dir="auto">{quiz.titre}</h1>
          <span className={quiz.publie ? "badge-succes" : "badge-neutre"}>{t(quiz.publie ? "quiz.publieBadge" : "quiz.brouillon")}</span>
        </div>
        {quiz.consigne && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-secondary" dir="auto">{quiz.consigne}</p>}
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up flex flex-col gap-3 p-5">
          <p className="text-sm text-ink-secondary">{t(quiz.publie ? "quiz.etatPublie" : quiz.questions.length === 0 ? "quiz.etatVide" : "quiz.etatBrouillon")}</p>
          {quiz.passages > 0 && <p className="text-sm text-ink-secondary">{t("quiz.dejaPasse", { n: quiz.passages })}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <FormulaireAction action={publierQuizAction}>
              <input type="hidden" name="id" value={quiz.id} />
              <input type="hidden" name="publie" value={quiz.publie ? "non" : "oui"} />
              <button type="submit" disabled={!quiz.publie && quiz.questions.length === 0} className={quiz.publie ? "btn-secondary" : "btn-primary"}>{t(quiz.publie ? "quiz.depublier" : "quiz.publier")}</button>
            </FormulaireAction>
            <Link href={`${base}/${quiz.id}/resultats`} className="btn-secondary">{t("quiz.resultats")}</Link>
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="section-title">{t("question.titre", { n: quiz.questions.length })}</h2>
          {quiz.questions.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("question.aucune")}</p>}
          {quiz.questions.map((q, rang) => (
            <article key={q.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="eyebrow">{t("question.numero", { n: rang + 1 })}</p>
                  <p className="whitespace-pre-wrap font-bold text-ink-primary" dir="auto">{q.enonce}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  {([["monter", ArrowUp, rang === 0], ["descendre", ArrowDown, rang === quiz.questions.length - 1]] as const).map(([sens, Icone, auBout]) => (
                    <FormulaireAction key={sens} action={deplacerQuestionAction}>
                      <input type="hidden" name="id" value={q.id} />
                      <input type="hidden" name="sens" value={sens} />
                      <button type="submit" disabled={auBout} aria-label={t(`question.${sens}`, { n: rang + 1 })} title={t(`question.${sens}`, { n: rang + 1 })} className="flex h-9 w-9 items-center justify-center rounded-lg border border-space-border text-ink-secondary hover:bg-sauge/50 disabled:opacity-30">
                        <Icone className="h-4 w-4" aria-hidden />
                      </button>
                    </FormulaireAction>
                  ))}
                </div>
              </div>
              <ul className="flex flex-col gap-1 text-sm">
                {q.choix.map((choix, i) => (
                  <li key={i} className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${i === q.bonneReponse ? "border-succes/50 bg-succes-fond font-bold text-ink-primary" : "border-space-border text-ink-secondary"}`}>
                    <span className="min-w-0 flex-1" dir="auto">{choix}</span>
                    {i === q.bonneReponse && (
                      <span className="flex shrink-0 items-center gap-1 text-xs"><Icon name="valider" className="h-4 w-4" aria-hidden />{t("question.bonne")}</span>
                    )}
                  </li>
                ))}
              </ul>
              {q.explication && <p className="whitespace-pre-wrap text-sm text-ink-secondary" dir="auto">{t("question.explication", { texte: q.explication })}</p>}

              <details className="border-t border-space-border pt-3">
                <summary className="link-muted cursor-pointer text-sm">{t("question.modifier")}</summary>
                <FormulaireAction action={enregistrerQuestionAction} className="mt-3 flex flex-col gap-3">
                  <ChampsQuestion quizId={quiz.id} question={q} />
                  <div><button type="submit" className="btn-secondary">{t("question.enregistrer")}</button></div>
                </FormulaireAction>
                <FormulaireAction action={supprimerQuestionAction} confirmation={t("question.supprimerConfirmer", { n: rang + 1 })} className="mt-3">
                  <input type="hidden" name="id" value={q.id} />
                  <button type="submit" className="btn-danger">{t("question.supprimer")}</button>
                </FormulaireAction>
              </details>
            </article>
          ))}
        </section>

        <section className="card animate-fade-in-up p-5">
          <h2 className="section-title mb-4">{t("question.ajouter")}</h2>
          {quiz.questions.length >= QUESTIONS_MAX ? (
            <p className="text-sm text-ink-secondary">{t("question.plein", { n: QUESTIONS_MAX })}</p>
          ) : (
            <FormulaireAction action={enregistrerQuestionAction} className="flex flex-col gap-3">
              <ChampsQuestion quizId={quiz.id} />
              <div><button type="submit" className="btn-primary">{t("question.ajouter")}</button></div>
            </FormulaireAction>
          )}
        </section>

        <details className="card animate-fade-in-up p-5">
          <summary className="section-title cursor-pointer">{t("quiz.reglages")}</summary>
          <FormulaireAction action={enregistrerQuizAction} className="mt-4 flex flex-col gap-3">
            <ChampsQuiz matiereId={quiz.matiere.id} classes={quiz.classes} quiz={quiz} />
            <div><button type="submit" className="btn-secondary">{t("quiz.enregistrer")}</button></div>
          </FormulaireAction>
          <FormulaireAction action={supprimerQuizAction} confirmation={t("quiz.supprimerConfirmer", { titre: quiz.titre })} className="mt-4 border-t border-space-border pt-4">
            <input type="hidden" name="id" value={quiz.id} />
            <input type="hidden" name="matiereId" value={quiz.matiere.id} />
            <button type="submit" className="btn-danger">{t("quiz.supprimer")}</button>
          </FormulaireAction>
        </details>
      </fieldset>
    </div>
  );
}
