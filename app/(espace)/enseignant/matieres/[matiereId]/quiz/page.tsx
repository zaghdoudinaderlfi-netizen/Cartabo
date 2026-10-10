import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { quizDeLEnseignant } from "@/lib/quiz";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { ChampsQuiz } from "@/components/quiz/champs-quiz";
import { enregistrerQuizAction, publierQuizAction } from "../../../quiz-actions";

/** Quiz d'une matière de l'enseignant. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function QuizMatierePage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("quiz"), getLocale()]);
  const donnees = await quizDeLEnseignant(etablissementDe(acces), acces.id, matiereId);
  if (!donnees) notFound();
  const { matiere, classes, quiz } = donnees;
  const nomClasse = new Map(classes.map((c) => [c.id, c.nom]));
  const base = `${adresseMatiere(matiere.id)}/quiz`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={adresseMatiere(matiere.id)} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {nomLocalise(langue, matiere)}
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        {quiz.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>}
        {quiz.map((q) => (
          <section key={q.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <h2 className="section-title min-w-0 flex-1 basis-48" dir="auto">
                <Link href={`${base}/${q.id}`} className="hover:underline">{q.titre}</Link>
              </h2>
              <span className={q.publie ? "badge-succes" : "badge-neutre"}>{t(q.publie ? "quiz.publieBadge" : "quiz.brouillon")}</span>
            </div>
            <p className="text-xs text-ink-muted">
              {t("quiz.pour", { classes: q.classeIds.map((id) => isoler(nomClasse.get(id) ?? "")).join(" · ") })} · {t("quiz.compte", { questions: q.questions, participants: q.participants })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`${base}/${q.id}`} className="btn-primary">{t("quiz.ouvrir")}</Link>
              <Link href={`${base}/${q.id}/resultats`} className="btn-secondary">{t("quiz.resultats")}</Link>
              <FormulaireAction action={publierQuizAction}>
                <input type="hidden" name="id" value={q.id} />
                <input type="hidden" name="publie" value={q.publie ? "non" : "oui"} />
                <button type="submit" className="btn-secondary">{t(q.publie ? "quiz.depublier" : "quiz.publier")}</button>
              </FormulaireAction>
            </div>
          </section>
        ))}

        <section className="card animate-fade-in-up p-5">
          <h2 className="section-title mb-4">{t("quiz.ajouter")}</h2>
          <FormulaireAction action={enregistrerQuizAction} className="flex flex-col gap-3">
            <ChampsQuiz matiereId={matiere.id} classes={classes} />
            <div><button type="submit" className="btn-primary">{t("quiz.ajouter")}</button></div>
          </FormulaireAction>
        </section>
      </fieldset>
    </div>
  );
}
