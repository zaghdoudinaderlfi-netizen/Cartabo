import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, FileCheck2, Gamepad2, Medal, Users } from "lucide-react";
import { Trimestre } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import { NIVEAU_LABELS } from "@/lib/classes";
import { TRIMESTRE_LABELS, trimestreActuel } from "@/lib/suivi-oral";
import { lirePoids, statistiquesInvestissementClasse } from "@/lib/investissement";
import {
  COMPOSANTES,
  COMPOSANTE_LABELS,
  POIDS_DEFAUT,
  SEUIL_DEPOT_CORRECT,
  formaterDuree,
} from "@/lib/investissement-constants";

const TRIMESTRES: Trimestre[] = ["T1", "T2", "T3"];

const COULEUR_COMPOSANTE = {
  depots: "bg-neon-violet",
  quiz: "bg-neon-blue",
  exercices: "bg-neon-cyan",
  temps: "bg-emerald-400",
} as const;

const MEDAILLES = ["text-yellow-400", "text-slate-300", "text-amber-600"];

function estTrimestreValide(valeur: string | undefined): valeur is Trimestre {
  return valeur === "T1" || valeur === "T2" || valeur === "T3";
}

function pourcent(taux: number | null) {
  return taux === null ? "—" : `${Math.round(taux * 100)} %`;
}

export default async function InvestissementClassePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id: classeId } = await params;
  const recherche = await searchParams;
  const trimestre = estTrimestreValide(recherche.trimestre) ? recherche.trimestre : trimestreActuel();
  const poids = lirePoids(recherche, POIDS_DEFAUT);

  const acces = await accesProfOuCollegue();
  if (!acces || !peutAccederClasse(acces, classeId)) notFound();

  const classe = await prisma.classe.findUnique({
    where: { id: classeId },
    select: { id: true, nom: true, niveau: true },
  });
  if (!classe) notFound();

  const stats = await statistiquesInvestissementClasse(classeId, trimestre, poids);
  const requetePoids = COMPOSANTES.map((c) => `${c}=${poids[c]}`).join("&");
  const totalPoids = COMPOSANTES.reduce((acc, c) => acc + poids[c], 0);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 pb-10">
      <Link href="/prof/classes" className="btn-secondary w-fit animate-fade-in-up">
        <ArrowLeft className="h-4 w-4" />
        Retour aux classes
      </Link>

      <div className="animate-fade-in-up">
        <h1 className="page-title">Investissement — {classe.nom}</h1>
        <p className="text-sm text-ink-secondary">
          {NIVEAU_LABELS[classe.niveau]} · dépôts, quiz, exercices et temps passé sur le site, pour
          t&apos;aider à fixer la note orale de fin de trimestre.
        </p>
      </div>

      <div className="card animate-fade-in-up flex flex-wrap gap-2 p-4 [animation-delay:30ms]">
        {TRIMESTRES.map((t) => (
          <Link
            key={t}
            href={`/prof/classes/${classeId}/investissement?trimestre=${t}&${requetePoids}`}
            className={t === trimestre ? "btn-primary" : "btn-secondary"}
          >
            {TRIMESTRE_LABELS[t]}
            {t === trimestreActuel() ? " (en cours)" : ""}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4 animate-fade-in-up [animation-delay:60ms] sm:grid-cols-4">
        <div className="card flex flex-col gap-1 p-4">
          <span className="icon-badge-nsi w-fit">
            <FileCheck2 className="h-4 w-4" />
          </span>
          <p className="font-heading text-2xl font-bold text-ink-primary">
            {stats.totalDepotsCorrects}
            <span className="text-base font-medium text-ink-muted"> / {stats.totalDepots}</span>
          </p>
          <p className="text-xs text-ink-secondary">Dépôts corrects (≥ {SEUIL_DEPOT_CORRECT} ★)</p>
        </div>
        <div className="card flex flex-col gap-1 p-4">
          <span className="icon-badge-snt w-fit">
            <Gamepad2 className="h-4 w-4" />
          </span>
          <p className="font-heading text-2xl font-bold text-ink-primary">{pourcent(stats.tauxQuizMoyen)}</p>
          <p className="text-xs text-ink-secondary">Réussite moyenne aux quiz</p>
        </div>
        <div className="card flex flex-col gap-1 p-4">
          <span className="icon-badge-nsi w-fit">
            <Clock className="h-4 w-4" />
          </span>
          <p className="font-heading text-2xl font-bold text-ink-primary">
            {formaterDuree(stats.tempsMoyenParEleve)}
          </p>
          <p className="text-xs text-ink-secondary">Temps moyen par élève (trimestre)</p>
        </div>
        <div className="card flex flex-col gap-1 p-4">
          <span className="icon-badge-snt w-fit">
            <Users className="h-4 w-4" />
          </span>
          <p className="font-heading text-2xl font-bold text-ink-primary">
            {stats.actifsAujourdhui}
            <span className="text-base font-medium text-ink-muted"> / {stats.eleves.length}</span>
          </p>
          <p className="text-xs text-ink-secondary">Élèves venus sur le site aujourd&apos;hui</p>
        </div>
      </div>

      <form
        method="get"
        className="card flex flex-col gap-3 p-4 animate-fade-in-up [animation-delay:90ms]"
      >
        <input type="hidden" name="trimestre" value={trimestre} />
        <div>
          <h2 className="font-heading text-base font-bold text-ink-primary">Calcul de la note suggérée</h2>
          <p className="text-xs text-ink-muted">
            Poids de chaque critère (total actuel : {totalPoids}). Dépôts corrects, exercices et temps
            sont comparés au meilleur élève de la classe ; les quiz comptent en taux de bonnes réponses.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          {COMPOSANTES.map((c) => (
            <label key={c} className="flex flex-col gap-1 text-xs text-ink-secondary">
              <span className="flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-full ${COULEUR_COMPOSANTE[c]}`} aria-hidden="true" />
                {COMPOSANTE_LABELS[c]}
              </span>
              <input
                type="number"
                name={c}
                min={0}
                max={100}
                defaultValue={poids[c]}
                className="input w-24"
              />
            </label>
          ))}
          <button type="submit" className="btn-primary">
            Recalculer
          </button>
          <Link href={`/prof/classes/${classeId}/investissement?trimestre=${trimestre}`} className="btn-secondary">
            Par défaut
          </Link>
        </div>
      </form>

      {stats.eleves.length === 0 ? (
        <div className="card animate-fade-in-up p-6 text-center">
          <p className="text-ink-secondary">Aucun élève dans cette classe pour le moment.</p>
        </div>
      ) : (
        <div className="card animate-fade-in-up overflow-x-auto p-0 [animation-delay:120ms]">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-space-border text-left text-[11px] uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3 font-semibold">#</th>
                <th className="px-4 py-3 font-semibold">Élève</th>
                <th className="px-4 py-3 font-semibold">Dépôts corrects</th>
                <th className="px-4 py-3 font-semibold">Quiz</th>
                <th className="px-4 py-3 font-semibold">Exercices</th>
                <th className="px-4 py-3 font-semibold">Temps sur le site</th>
                <th className="px-4 py-3 font-semibold">Suivi oral</th>
                <th className="px-4 py-3 text-right font-semibold">Note suggérée</th>
              </tr>
            </thead>
            <tbody>
              {stats.eleves.map((e, index) => (
                <tr key={e.id} className="border-b border-space-border/60 last:border-0 hover:bg-space-surface2/40">
                  <td className="px-4 py-3 align-top font-heading font-bold text-ink-secondary">
                    {index < 3 && e.note20 > 0 ? (
                      <Medal className={`h-5 w-5 ${MEDAILLES[index]}`} aria-label={`${index + 1}e`} />
                    ) : (
                      index + 1
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <Link
                      href={`/prof/classes/${classeId}/suivi/${e.id}?trimestre=${trimestre}`}
                      className="font-medium text-ink-primary hover:text-neon-cyan"
                      title="Ouvrir son suivi oral"
                    >
                      {e.prenom ? `${e.prenom} ${e.nom}` : e.nom}
                    </Link>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span className="font-semibold text-ink-primary">{e.depotsCorrects}</span>
                    <span className="text-ink-muted"> / {e.depots}</span>
                    {e.depotsGroupe > 0 && (
                      <p className="text-xs text-ink-muted">dont {e.depotsGroupe} en groupe</p>
                    )}
                    {e.depotsNonNotes > 0 && (
                      <p className="text-xs text-amber-400">
                        {e.depotsNonNotes} non noté{e.depotsNonNotes > 1 ? "s" : ""}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span className="font-semibold text-ink-primary">{pourcent(e.tauxQuiz)}</span>
                    <p className="text-xs text-ink-muted">
                      {e.quizJoues} quiz joué{e.quizJoues > 1 ? "s" : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span className="font-semibold text-ink-primary">{e.exercices}</span>
                    {e.exercicesGroupe > 0 && (
                      <p className="text-xs text-ink-muted">dont {e.exercicesGroupe} en groupe</p>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <span className="font-semibold text-ink-primary">{formaterDuree(e.tempsTotal)}</span>
                    <p className="text-xs text-ink-muted">
                      Aujourd&apos;hui : {formaterDuree(e.tempsAujourdhui)}
                      {e.joursActifs > 0 && ` · ${formaterDuree(Math.round(e.tempsTotal / e.joursActifs))}/jour`}
                    </p>
                    {e.tempsGroupe > 0 && (
                      <p className="text-xs text-ink-muted">dont {formaterDuree(e.tempsGroupe)} en groupe</p>
                    )}
                  </td>
                  <td className="px-4 py-3 align-top text-ink-secondary">
                    {e.noteSuiviOral !== null ? `${e.noteSuiviOral.toFixed(1)}/20` : "—"}
                  </td>
                  <td className="px-4 py-3 align-top">
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="font-heading text-lg font-bold text-ink-primary">
                        {e.note20.toFixed(1)}
                        <span className="text-xs font-medium text-ink-muted">/20</span>
                      </span>
                      <div
                        className="flex h-1.5 w-28 overflow-hidden rounded-full bg-space-border/60"
                        title={COMPOSANTES.map(
                          (c) => `${COMPOSANTE_LABELS[c]} : ${Math.round(e.scores[c] * 100)} %`,
                        ).join("\n")}
                      >
                        {totalPoids > 0 &&
                          COMPOSANTES.map((c) => (
                            <span
                              key={c}
                              className={COULEUR_COMPOSANTE[c]}
                              style={{ width: `${(poids[c] / totalPoids) * e.scores[c] * 100}%` }}
                            />
                          ))}
                      </div>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-ink-muted">
        Un dépôt est « correct » quand tu l&apos;as noté {SEUIL_DEPOT_CORRECT} étoiles ou plus. Le temps
        sur le site est compté quand l&apos;onglet est au premier plan (espace élève et pages de cours),
        depuis le 28/09/2026. Les exercices comptent ceux enregistrés sur le compte de l&apos;élève ou,
        s&apos;il y en a plus, ceux du travail déposé. Travail en groupe : un coéquipier reprend les exercices
        du dépôt rendu par son camarade, et le temps de celui-ci le jour du dépôt — il n&apos;est pas pénalisé parce que le
        groupe a travaillé sur un seul compte. La note suggérée est une aide : c&apos;est toi qui fixes la note finale dans le
        suivi oral.
      </p>
    </div>
  );
}
