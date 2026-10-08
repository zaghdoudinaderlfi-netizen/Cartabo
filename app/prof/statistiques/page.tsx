import Link from "next/link";
import { BarChart3, ChevronRight, Gamepad2, ListChecks, Percent, TrendingUp, Users } from "lucide-react";
import {
  apercuStatistiques,
  statsQuestionsRateesGlobal,
  statsScoreMoyenParClasseEtChapitre,
} from "@/lib/quiz";
import { MATIERE_LABELS } from "@/lib/cours";
import { NIVEAU_LABELS } from "@/lib/classes";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue } from "@/lib/acces-prof";

function tauxBadgeClasse(taux: number) {
  if (taux < 50) return "bg-red-500/10 text-red-400 ring-1 ring-red-500/30";
  if (taux < 75) return "bg-amber-500/10 text-amber-400 ring-1 ring-amber-500/30";
  return "bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/30";
}

function tauxBarreClasse(taux: number) {
  if (taux < 50) return "bg-red-400";
  if (taux < 75) return "bg-amber-400";
  return "bg-emerald-400";
}

export default async function StatistiquesPage() {
  const acces = await accesProfOuCollegue();
  const [questionsRatees, scoresParClasseChapitre, apercu, classes] = await Promise.all([
    statsQuestionsRateesGlobal(),
    statsScoreMoyenParClasseEtChapitre(),
    apercuStatistiques(),
    prisma.classe.findMany({
      where: !acces || acces.classeIds === null ? {} : { id: { in: acces.classeIds } },
      select: { id: true, nom: true, niveau: true, _count: { select: { eleves: true } } },
      orderBy: [{ niveau: "asc" }, { nom: "asc" }],
    }),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pb-10">
      <div className="animate-fade-in-up">
        <h1 className="page-title">Statistiques</h1>
        <p className="text-sm text-ink-secondary">
          Investissement des élèves par classe, puis aperçu pédagogique des quiz.
        </p>
      </div>

      {/* Investissement par classe (dépôts, quiz, exercices, temps, note suggérée) */}
      <section className="card flex flex-col gap-3 p-5 animate-fade-in-up [animation-delay:20ms]">
        <h2 className="section-title flex items-center gap-2">
          <TrendingUp className="h-5 w-5" />
          Investissement par classe
        </h2>
        <p className="text-xs text-ink-muted">
          Dépôts corrects, quiz, exercices, temps sur le site et note orale suggérée.
        </p>
        {classes.length === 0 ? (
          <p className="text-sm text-ink-muted">Aucune classe pour le moment.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {classes.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/prof/classes/${c.id}/investissement`}
                  className="item-arcade flex items-center justify-between gap-3 p-3 transition-colors hover:border-neon-blue/50"
                >
                  <span>
                    <span className="block font-medium text-ink-primary">{c.nom}</span>
                    <span className="text-xs text-ink-muted">
                      {NIVEAU_LABELS[c.niveau]} · {c._count.eleves} élève{c._count.eleves > 1 ? "s" : ""}
                    </span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <h2 className="section-title -mb-2 flex items-center gap-2">
        <Gamepad2 className="h-5 w-5" />
        Quiz
      </h2>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 animate-fade-in-up [animation-delay:30ms]">
        <div className="card flex flex-col gap-1 p-4">
          <span className="icon-badge-nsi w-fit">
            <Gamepad2 className="h-4 w-4" />
          </span>
          <p className="font-heading text-2xl font-bold text-ink-primary">{apercu.totalTentatives}</p>
          <p className="text-xs text-ink-secondary">
            Partie{apercu.totalTentatives > 1 ? "s" : ""} jouée{apercu.totalTentatives > 1 ? "s" : ""}
          </p>
        </div>
        <div className="card flex flex-col gap-1 p-4">
          <span className="icon-badge-snt w-fit">
            <Percent className="h-4 w-4" />
          </span>
          <p className="font-heading text-2xl font-bold text-ink-primary">{apercu.tauxReussiteMoyenGlobal}%</p>
          <p className="text-xs text-ink-secondary">Taux de réussite moyen</p>
        </div>
        <div className="card flex flex-col gap-1 p-4">
          <span className="icon-badge-nsi w-fit">
            <ListChecks className="h-4 w-4" />
          </span>
          <p className="font-heading text-2xl font-bold text-ink-primary">{apercu.nbQuizActifs}</p>
          <p className="text-xs text-ink-secondary">Quiz actif{apercu.nbQuizActifs > 1 ? "s" : ""}</p>
        </div>
      </div>

      <div className="card animate-fade-in-up flex flex-col gap-4 p-6 [animation-delay:60ms]">
        <h2 className="section-title flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-neon-cyan" />
          Questions les plus ratées (tous quiz confondus)
        </h2>

        {questionsRatees.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Aucune donnée pour le moment — les élèves n&apos;ont pas encore joué à un quiz.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {questionsRatees.map((q, i) => (
              <li
                key={q.id}
                className="flex flex-col gap-2 rounded-xl border border-space-border bg-space-surface2/60 p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-primary">
                      <span className="text-ink-muted">{i + 1}.</span> {q.enonce}
                    </p>
                    <Link
                      href={`/prof/quiz/${q.quizId}/resultats`}
                      className="link-muted text-xs"
                    >
                      {q.quizTitre} · {NIVEAU_LABELS[q.niveau]} · {MATIERE_LABELS[q.matiere]}
                      {q.chapitre != null ? ` · Ch. ${q.chapitre}` : ""}
                    </Link>
                  </div>
                  <span className={`badge shrink-0 px-2.5 ${tauxBadgeClasse(q.tauxReussite)}`}>
                    {q.tauxReussite}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-space-border">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${tauxBarreClasse(q.tauxReussite)}`}
                    style={{ width: `${q.tauxReussite}%` }}
                  />
                </div>
                <p className="text-xs text-ink-muted">
                  {q.nbCorrectes}/{q.nbReponses} bonne{q.nbReponses > 1 ? "s" : ""} réponse
                  {q.nbReponses > 1 ? "s" : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card animate-fade-in-up flex flex-col gap-4 p-6 [animation-delay:90ms]">
        <h2 className="section-title flex items-center gap-2">
          <Users className="h-5 w-5 text-neon-violet" />
          Score moyen par classe et par chapitre
        </h2>

        {scoresParClasseChapitre.length === 0 ? (
          <p className="text-sm text-ink-muted">
            Aucune donnée pour le moment — les élèves n&apos;ont pas encore joué à un quiz.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {scoresParClasseChapitre.map((s) => (
              <li
                key={`${s.classeId}-${s.chapitre}-${s.niveau}-${s.matiere}`}
                className="flex flex-col gap-2 rounded-xl border border-space-border bg-space-surface2/60 p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-ink-primary">{s.classeNom}</p>
                    <p className="text-xs text-ink-muted">
                      {NIVEAU_LABELS[s.niveau]} · {MATIERE_LABELS[s.matiere]}
                      {s.chapitre != null ? ` · Ch. ${s.chapitre}` : " · sans chapitre"}
                    </p>
                  </div>
                  <span className={`badge shrink-0 px-2.5 ${tauxBadgeClasse(s.tauxReussiteMoyen)}`}>
                    {s.tauxReussiteMoyen}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-space-border">
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${tauxBarreClasse(s.tauxReussiteMoyen)}`}
                    style={{ width: `${s.tauxReussiteMoyen}%` }}
                  />
                </div>
                <p className="text-xs text-ink-muted">
                  {s.nbTentatives} tentative{s.nbTentatives > 1 ? "s" : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
