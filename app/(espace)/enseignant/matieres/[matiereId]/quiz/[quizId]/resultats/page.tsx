import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler } from "@/i18n/config";
import { resultatsDuQuiz } from "@/lib/quiz";
import { pourcentage } from "@/lib/quiz-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";

/** Résultats d'un quiz de l'enseignant, classe par classe, puis question par question. Un quiz qui n'est pas le sien : introuvable. */
export default async function ResultatsQuizPage({ params }: { params: Promise<{ matiereId: string; quizId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, quizId }, t, langue] = await Promise.all([params, getTranslations("quiz.resultats"), getLocale()]);
  const donnees = await resultatsDuQuiz(etablissementDe(acces), acces.id, quizId);
  if (!donnees || donnees.quiz.matiere.id !== matiereId) notFound();
  const { quiz, classes, questions } = donnees;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`${adresseMatiere(quiz.matiere.id)}/quiz/${quiz.id}`} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          <span dir="auto">{quiz.titre}</span>
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      {classes.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("aucuneClasse")}</p>}
      {classes.map((classe) => {
        const participants = classe.eleves.filter((e) => e.passages > 0).length;
        return (
          <section key={classe.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="section-title">{isoler(classe.nom)}</h2>
              <p className="text-sm text-ink-secondary">{t("participation", { n: participants, total: classe.eleves.length })}</p>
            </div>
            {classe.eleves.length === 0 ? (
              <p className="text-sm text-ink-secondary">{t("aucunEleve")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm text-ink-primary">
                  <thead>
                    <tr className="text-xs text-ink-secondary">
                      <th scope="col" className="py-2 pe-3 text-start font-medium">{t("eleve")}</th>
                      <th scope="col" className="py-2 pe-3 text-start font-medium">{t("meilleur")}</th>
                      <th scope="col" className="py-2 pe-3 text-start font-medium">{t("passages")}</th>
                      <th scope="col" className="py-2 text-start font-medium">{t("dernier")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classe.eleves.map(({ eleve, passages, meilleur, dernierLe }) => (
                      <tr key={eleve.id} className="border-t border-space-border">
                        <th scope="row" className="py-2 pe-3 text-start font-bold">{nomCompletLocalise(langue, eleve)}</th>
                        <td className="py-2 pe-3">
                          {meilleur ? (
                            <span dir="ltr">{meilleur.score} / {meilleur.total}</span>
                          ) : (
                            <span className="text-ink-muted">{t("pasPasse")}</span>
                          )}
                        </td>
                        <td className="py-2 pe-3">{passages}</td>
                        <td className="py-2">{dernierLe ? formaterDate(langue, dernierLe) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}

      <section className="card animate-fade-in-up flex flex-col gap-3 p-5">
        <h2 className="section-title">{t("parQuestion")}</h2>
        {questions.length === 0 ? (
          <p className="text-sm text-ink-secondary">{t("aucuneQuestion")}</p>
        ) : (
          <ol className="flex flex-col divide-y divide-space-border">
            {questions.map((q, rang) => (
              <li key={q.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                <p className="min-w-0 flex-1 basis-56 text-sm text-ink-primary" dir="auto">
                  <span className="font-bold">{rang + 1}.</span> {q.enonce}
                </p>
                <p className="text-sm text-ink-secondary">
                  {q.reponses === 0 ? t("sansReponse") : t("reussite", { justes: q.justes, reponses: q.reponses, pourcent: pourcentage(q.justes, q.reponses) })}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="text-xs text-ink-muted">{t("horsMoyenne")}</p>
    </div>
  );
}
