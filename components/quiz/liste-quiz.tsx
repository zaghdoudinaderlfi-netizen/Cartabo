import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import type { quizDeLEleve } from "@/lib/quiz";

/** Quiz d'une classe, par matière, avec le meilleur score de l'élève. Les données viennent de lib/quiz.ts, qui porte les contrôles d'accès. */
export async function ListeQuiz({ quiz, base }: { quiz: Awaited<ReturnType<typeof quizDeLEleve>>; /** Adresse des quiz de l'élève ; absente pour le parent, qui lit les résultats sans passer le quiz. */ base?: string }) {
  const [t, langue] = await Promise.all([getTranslations("quiz.eleve"), getLocale()]);
  if (quiz.length === 0) return <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>;

  const parMatiere = new Map<string, { nom: string; quiz: typeof quiz }>();
  for (const q of quiz) {
    const groupe = parMatiere.get(q.matiere.id) ?? { nom: nomLocalise(langue, q.matiere), quiz: [] };
    groupe.quiz.push(q);
    parMatiere.set(q.matiere.id, groupe);
  }

  return (
    <div className="flex flex-col gap-4">
      {[...parMatiere.entries()].map(([id, groupe]) => (
        <section key={id} className="card flex flex-col gap-2 p-5">
          <h3 className="section-title">{groupe.nom}</h3>
          <ul className="flex flex-col divide-y divide-space-border">
            {groupe.quiz.map((q) => {
              const contenu = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-ink-primary" dir="auto">{q.titre}</span>
                    <span className="block text-xs text-ink-muted">
                      {t("par", { nom: nomCompletLocalise(langue, q.enseignant) })} · {t("questions", { n: q.questions })}
                    </span>
                  </span>
                  {q.meilleur ? (
                    <span className="badge-succes shrink-0">{t("meilleur", { score: q.meilleur.score, total: q.meilleur.total })}</span>
                  ) : (
                    <span className="badge-neutre shrink-0">{t("pasEncore")}</span>
                  )}
                </>
              );
              return (
                <li key={q.id}>
                  {base ? (
                    <Link href={`${base}/${q.id}`} className="flex min-h-11 items-center gap-3 py-2 hover:underline">
                      {contenu}
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted rtl:rotate-180" aria-hidden />
                    </Link>
                  ) : (
                    <div className="flex min-h-11 items-center gap-3 py-2">{contenu}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
