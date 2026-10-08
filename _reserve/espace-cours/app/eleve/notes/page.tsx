import { auth } from "@/auth";
import { Lock, Mic, Star } from "lucide-react";
import { obtenirSuiviEleve, obtenirProgressionEleve, TRIMESTRE_LABELS } from "@/lib/suivi-oral";
import { trimestreEstCloture } from "@/lib/trimestre";
import { EtoilesAffichage } from "@/components/suivi/etoiles";
import { ProgressionBouclier } from "@/components/suivi/bouclier";
import { listerEvaluationsEleve } from "@/lib/evaluation-orale";
import { NIVEAUX, pointsCritere } from "@/lib/grilles-oral";

export default async function EleveNotesPage() {
  const session = await auth();

  const [suivi, progression, trimestreCloture, evaluations] = session?.user?.id
    ? await Promise.all([
        obtenirSuiviEleve(session.user.id),
        obtenirProgressionEleve(session.user.id),
        trimestreEstCloture(),
        listerEvaluationsEleve(session.user.id),
      ])
    : [[], null, false, []];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="page-title animate-fade-in-up">Mes notes</h1>

      {evaluations.map((ev) => (
        <section key={ev.id} className="card-hard card-hard-violet animate-fade-in-up p-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <h2 className="section-title flex items-center gap-2">
              <Mic className="h-5 w-5" style={{ color: "rgb(var(--neon-violet))" }} />
              {ev.grille.titre}
            </h2>
            <p className="font-heading text-2xl font-bold text-ink-primary">{ev.note.toFixed(1)} / 20</p>
          </div>
          <ul className="flex flex-col gap-2">
            {ev.grille.criteres.map((c) => {
              const n = ev.niveaux[c.id];
              // Critère ajouté à la grille après cette évaluation : non noté.
              if (n === undefined) return null;
              return (
                <li key={c.id} className="item-arcade flex flex-col gap-1 p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="font-medium text-ink-primary">{c.titre}</p>
                    <p className="text-sm text-ink-secondary">
                      <span className="font-semibold">{NIVEAUX[n].label}</span> · {pointsCritere(c, n)} / {c.points}
                    </p>
                  </div>
                  <p className="text-xs text-ink-muted">{c.descripteurs[n]}</p>
                </li>
              );
            })}
          </ul>
          {ev.commentaire && (
            <p className="mt-4 whitespace-pre-line rounded-lg border border-space-border bg-space-surface2/50 p-3 text-sm text-ink-secondary">
              <span className="font-semibold text-ink-primary">Commentaire du professeur : </span>
              {ev.commentaire}
            </p>
          )}
        </section>
      ))}

      {progression && (
        <section className="card-hard card-hard-violet animate-fade-in-up p-6">
          <ProgressionBouclier {...progression} />
        </section>
      )}

      {suivi.length > 0 && (
        <section className="card-hard card-hard-violet animate-fade-in-up p-6">
          <h2 className="section-title mb-4 flex items-center gap-2">
            <Star className="h-5 w-5" style={{ color: "rgb(var(--neon-violet))" }} />
            Vie de classe — note orale
          </h2>
          <ul className="flex flex-col gap-3">
            {suivi.map((t) => {
              const noteMasquee = t.estActuel && !trimestreCloture;
              return (
                <li key={t.trimestre} className="item-arcade flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="font-medium text-ink-primary">
                      {TRIMESTRE_LABELS[t.trimestre]}
                      {t.estActuel && <span className="ml-2 text-xs text-ink-muted">(en cours)</span>}
                    </p>
                    {t.moyenne0a5 !== null && <EtoilesAffichage valeur={t.moyenne0a5} taille="h-4 w-4" />}
                  </div>
                  {noteMasquee ? (
                    <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                      <Lock className="h-3.5 w-3.5" />
                      Visible à la clôture du trimestre
                    </p>
                  ) : (
                    <p className="font-heading text-lg font-bold text-ink-primary">
                      {t.note20 !== null ? `${t.note20.toFixed(1)} / 20` : "—"}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
