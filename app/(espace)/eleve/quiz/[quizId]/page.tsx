import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { quizPourLEleve } from "@/lib/quiz";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { CalculatriceDeLaMatiere } from "@/components/espace/calculatrice-de-la-matiere";
import { PasserQuiz } from "@/components/quiz/passer-quiz";

/** Un quiz à passer. Un brouillon, ou le quiz d'une autre classe : introuvable. */
export default async function QuizDeLElevePage({ params }: { params: Promise<{ quizId: string }> }) {
  const acces = await exigerRole("ELEVE");
  const [{ quizId }, t, langue] = await Promise.all([params, getTranslations("quiz.eleve"), getLocale()]);
  const quiz = await quizPourLEleve(etablissementDe(acces), acces.id, quizId);
  if (!quiz) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/eleve/quiz" className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retour")}
        </Link>
        <p className="eyebrow mt-3">{nomLocalise(langue, quiz.matiere)}</p>
        <CalculatriceDeLaMatiere etablissementId={etablissementDe(acces)} matiereId={quiz.matiere.id} />
        <h1 className="page-title mt-1" dir="auto">{quiz.titre}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {t("par", { nom: nomCompletLocalise(langue, quiz.enseignant) })} · {t("questions", { n: quiz.questions.length })}
          {quiz.meilleur && <> · {t("meilleur", { score: quiz.meilleur.score, total: quiz.meilleur.total })}</>}
        </p>
        {quiz.consigne && <p className="mt-3 whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{quiz.consigne}</p>}
        <p className="mt-3 text-xs text-ink-muted">{t(acces.isDemo ? "demo" : "horsMoyenne")}</p>
      </div>
      {/* En démonstration rien n'est enregistré : le quiz se repasse sans limite. */}
      <PasserQuiz quizId={quiz.id} questions={quiz.questions} restants={acces.isDemo ? 1 : quiz.restants} dejaPasse={quiz.passages > 0} />
    </div>
  );
}
