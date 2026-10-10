import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { quizDeLEleve } from "@/lib/quiz";
import { ListeQuiz } from "@/components/quiz/liste-quiz";

export default async function QuizElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, quiz] = await Promise.all([getTranslations("quiz.eleve"), quizDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <ListeQuiz quiz={quiz} base="/eleve/quiz" />
    </div>
  );
}
