import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { cartesPourLEleve, quizPourLEleve } from "@/lib/quiz";
import { CartesRevision } from "@/components/quiz/cartes-revision";

/** Cartes de révision d'un quiz, ouvertes une fois le quiz passé. Avant : retour au quiz. */
export default async function CartesDuQuizPage({ params }: { params: Promise<{ quizId: string }> }) {
  const acces = await exigerRole("ELEVE");
  const [{ quizId }, t, langue] = await Promise.all([params, getTranslations("quiz.cartes"), getLocale()]);
  const etablissementId = etablissementDe(acces);
  const quiz = await cartesPourLEleve(etablissementId, acces.id, quizId);
  if (!quiz) {
    if (!(await quizPourLEleve(etablissementId, acces.id, quizId))) notFound();
    redirect(`/eleve/quiz/${encodeURIComponent(quizId)}`);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`/eleve/quiz/${quiz.id}`} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          <span dir="auto">{quiz.titre}</span>
        </Link>
        <p className="eyebrow mt-3">{nomLocalise(langue, quiz.matiere)}</p>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <CartesRevision cartes={quiz.cartes} />
    </div>
  );
}
