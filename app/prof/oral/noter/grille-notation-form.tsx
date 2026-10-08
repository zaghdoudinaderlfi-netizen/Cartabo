"use client";

import { useActionState, useState } from "react";
import { Users, UserRound } from "lucide-react";
import { NIVEAUX, noteGrille, pointsCritere, type GrilleOral } from "@/lib/grilles-oral";
import { enregistrerEvaluationOraleAction } from "../actions";

const COULEURS_NIVEAU = [
  "border-red-500/60 bg-red-500/15",
  "border-orange-500/60 bg-orange-500/15",
  "border-amber-400/60 bg-amber-400/15",
  "border-lime-400/60 bg-lime-400/15",
  "border-emerald-400/60 bg-emerald-400/15",
];

export type EleveGrille = { id: string; nom: string };

/**
 * Grille de notation : pour chaque critère, le prof clique la case du niveau
 * atteint (descripteur visible). La note /20 se met à jour en direct ; elle
 * est recalculée côté serveur à l'enregistrement.
 *
 * Oral de groupe : la grille commune s'applique à tout le groupe. En
 * choisissant un élève en haut, on peut lui donner un autre niveau sur
 * certains critères (ajustement) et un commentaire personnel en plus du
 * commentaire commun. Chaque élève garde une note calculée par la grille.
 *
 * « Enregistrer le brouillon » garde une grille incomplète sans rien publier
 * (noter pendant l'oral, finir plus tard) ; impossible une fois la note publiée.
 */
export function GrilleNotationForm({
  grille,
  eleves,
  niveauxInitiaux,
  ajustementsInitiaux,
  commentaireInitial,
  commentairesPersoInitiaux,
  brouillonPossible,
}: {
  grille: GrilleOral;
  eleves: EleveGrille[];
  niveauxInitiaux: Record<string, number>;
  ajustementsInitiaux: Record<string, Record<string, number>>;
  commentaireInitial: string;
  commentairesPersoInitiaux: Record<string, string>;
  brouillonPossible: boolean;
}) {
  const [niveaux, setNiveaux] = useState<Record<string, number>>(niveauxInitiaux);
  const [ajustements, setAjustements] = useState<Record<string, Record<string, number>>>(ajustementsInitiaux);
  // null = grille commune ; sinon l'élève dont on ajuste la grille.
  const [cible, setCible] = useState<string | null>(null);
  const [erreur, formAction, isPending] = useActionState(enregistrerEvaluationOraleAction, undefined);

  const estGroupe = eleves.length > 1;
  const niveauxEleve = (id: string) => ({ ...niveaux, ...ajustements[id] });
  const notes = eleves.map((e) => ({ eleve: e, note: noteGrille(grille, niveauxEleve(e.id)) }));
  const restants = grille.criteres.filter((c) =>
    eleves.some((e) => niveauxEleve(e.id)[c.id] === undefined),
  ).length;
  const nomCible = eleves.find((e) => e.id === cible)?.nom;

  function choisir(critereId: string, n: number) {
    if (cible === null) {
      setNiveaux((prec) => ({ ...prec, [critereId]: n }));
      return;
    }
    setAjustements((prec) => {
      const perso = { ...prec[cible] };
      // Revenir au niveau commun (ou recliquer l'ajustement) retire l'ajustement.
      if (n === niveaux[critereId] || perso[critereId] === n) delete perso[critereId];
      else perso[critereId] = n;
      return { ...prec, [cible]: perso };
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="grille" value={grille.id} />
      {eleves.map((e) => (
        <input key={e.id} type="hidden" name="eleveId" value={e.id} />
      ))}
      {eleves.flatMap((e) =>
        Object.entries(ajustements[e.id] ?? {}).map(([critereId, n]) => (
          <input key={`${e.id}-${critereId}`} type="hidden" name={`ajust-${e.id}-${critereId}`} value={n} />
        )),
      )}

      <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-ink-secondary">
        {grille.consigne}
      </p>

      {estGroupe && (
        <div className="card sticky top-3 z-10 flex flex-col gap-2 p-3 shadow-lg">
          <p className="text-xs text-ink-muted">
            Remplis la grille commune, puis choisis un élève pour lui donner un autre niveau sur un critère
            (reclique le niveau commun pour annuler).
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setCible(null)}
              aria-pressed={cible === null}
              className={cible === null ? "btn-primary" : "btn-secondary"}
            >
              <Users className="h-4 w-4" />
              Grille commune
            </button>
            {notes.map(({ eleve: e, note }) => {
              const nbAjust = Object.keys(ajustements[e.id] ?? {}).length;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setCible(e.id)}
                  aria-pressed={cible === e.id}
                  className={cible === e.id ? "btn-primary" : "btn-secondary"}
                >
                  <UserRound className="h-4 w-4" />
                  {e.nom}
                  <span className="font-bold">{note !== null ? note.toFixed(1) : "—"}</span>
                  {nbAjust > 0 && (
                    <span className="rounded-full bg-fuchsia-500/20 px-1.5 text-xs text-fuchsia-600 dark:text-fuchsia-300">
                      {nbAjust} ajust.
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {nomCible && (
            <p className="text-sm font-medium text-fuchsia-600 dark:text-fuchsia-300">
              Ajustement pour {nomCible} : les clics ne changent que sa grille.
            </p>
          )}
        </div>
      )}

      {grille.criteres.map((critere, index) => {
        const commun = niveaux[critere.id];
        const perso = cible !== null ? ajustements[cible]?.[critere.id] : undefined;
        const choisi = perso ?? commun;
        const ajustesIci = eleves.filter((e) => ajustements[e.id]?.[critere.id] !== undefined);
        return (
          <fieldset
            key={critere.id}
            className={`card flex flex-col gap-3 p-4 ${perso !== undefined ? "border-fuchsia-500/60" : ""}`}
          >
            <legend className="sr-only">{critere.titre}</legend>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-heading font-bold text-ink-primary">
                {index + 1}. {critere.titre}
              </p>
              <p className="text-sm text-ink-muted">
                {choisi !== undefined ? (
                  <span className="font-bold text-ink-primary">{pointsCritere(critere, choisi)}</span>
                ) : (
                  "—"
                )}{" "}
                / {critere.points} pts
              </p>
            </div>
            <input type="hidden" name={`niveau-${critere.id}`} value={commun ?? ""} />
            <div className="grid gap-2 sm:grid-cols-5">
              {NIVEAUX.map((niveau, n) => {
                const estCommun = cible !== null && perso !== undefined && commun === n;
                return (
                  <button
                    key={niveau.label}
                    type="button"
                    aria-pressed={choisi === n}
                    onClick={() => choisir(critere.id, n)}
                    className={`flex flex-col gap-1 rounded-lg border p-2.5 text-left transition ${
                      choisi === n
                        ? `${COULEURS_NIVEAU[n]} ring-2 ${perso !== undefined ? "ring-fuchsia-500/70" : "ring-neon-cyan/50"}`
                        : estCommun
                          ? "border-dashed border-neon-cyan/60 bg-space-surface2/40"
                          : "border-space-border bg-space-surface2/40 hover:border-neon-blue/50"
                    }`}
                  >
                    <span className="flex items-baseline justify-between gap-1 text-xs font-bold text-ink-primary">
                      {niveau.label}
                      <span className="font-medium text-ink-muted">{pointsCritere(critere, n)}</span>
                    </span>
                    <span className="text-xs leading-snug text-ink-secondary">{critere.descripteurs[n]}</span>
                  </button>
                );
              })}
            </div>
            {estGroupe && ajustesIci.length > 0 && (
              <p className="flex flex-wrap gap-1.5 text-xs">
                {ajustesIci.map((e) => (
                  <span
                    key={e.id}
                    className="rounded-full border border-fuchsia-500/40 bg-fuchsia-500/10 px-2 py-0.5 text-fuchsia-700 dark:text-fuchsia-200"
                  >
                    {e.nom} : {NIVEAUX[ajustements[e.id][critere.id]].label}
                  </span>
                ))}
              </p>
            )}
          </fieldset>
        );
      })}

      <div className="card flex flex-col gap-2 p-4">
        <label htmlFor="commentaire" className="field-label">
          Commentaire {estGroupe ? "pour tout le groupe" : "pour l'élève"}{" "}
          <span className="font-normal text-ink-muted">(conseils, points à travailler)</span>
        </label>
        <textarea id="commentaire" name="commentaire" rows={3} defaultValue={commentaireInitial} className="input" />
        {estGroupe &&
          eleves.map((e) => (
            // Toujours dans le DOM (masqué hors de son onglet) pour être envoyé avec le formulaire.
            <div key={e.id} className={cible === e.id ? "mt-2 flex flex-col gap-2" : "hidden"}>
              <label htmlFor={`commentaire-${e.id}`} className="field-label text-fuchsia-600 dark:text-fuchsia-300">
                Commentaire personnel pour {e.nom}{" "}
                <span className="font-normal text-ink-muted">(ajouté après le commentaire commun)</span>
              </label>
              <textarea
                id={`commentaire-${e.id}`}
                name={`commentaire-${e.id}`}
                rows={2}
                defaultValue={commentairesPersoInitiaux[e.id] ?? ""}
                className="input"
              />
            </div>
          ))}
      </div>

      <div className="card sticky bottom-3 flex flex-wrap items-center justify-between gap-3 p-4 shadow-lg">
        {estGroupe ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {notes.map(({ eleve: e, note }) => (
              <li key={e.id} className="text-sm text-ink-secondary">
                {e.nom} :{" "}
                <span className="font-heading text-lg font-bold text-ink-primary">
                  {note !== null ? note.toFixed(1) : "—"}
                </span>
                <span className="text-ink-muted">/20</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="font-heading text-2xl font-bold text-ink-primary">
            {notes[0]?.note != null ? notes[0].note.toFixed(1) : "—"}
            <span className="text-base font-medium text-ink-muted"> / 20</span>
          </p>
        )}
        {restants > 0 && (
          <span className="text-sm text-amber-400">
            {restants} critère{restants > 1 ? "s" : ""} à noter
          </span>
        )}
        <div className="flex flex-wrap gap-2">
          {brouillonPossible && (
            <button type="submit" name="brouillon" value="1" disabled={isPending} className="btn-secondary">
              Enregistrer le brouillon
            </button>
          )}
          <button type="submit" disabled={isPending || restants > 0} className="btn-secondary">
            Publier
          </button>
          <button
            type="submit"
            name="suivant"
            value="1"
            disabled={isPending || restants > 0}
            className="btn-primary"
          >
            {estGroupe ? "Publier et suivant" : "Publier et élève suivant"}
          </button>
        </div>
        {erreur && <p className="w-full text-sm text-red-400">{erreur}</p>}
      </div>
    </form>
  );
}
