"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, Users } from "lucide-react";
import { TAILLE_MAX_GROUPE } from "@/lib/grilles-oral";
import { LiensDepotEleve, type LiensDepot } from "./liens-depot";

// `depot` : undefined si la grille n'est rattachée à aucun projet déposé.
// `brouillon` : grille commencée mais note pas encore publiée.
// `groupe` : id du dépôt du projet partagé avec des coéquipiers (null si seul).
export type EleveOral = {
  id: string;
  nom: string;
  note: number | null;
  brouillon: boolean;
  depot?: LiensDepot | null;
  groupe?: string | null;
};

function StatutNote({ note, brouillon }: { note: number | null; brouillon: boolean }) {
  if (note !== null) return <span className="font-heading font-bold text-ink-primary">{note.toFixed(1)}/20</span>;
  if (brouillon)
    return (
      <span className="rounded-full border border-amber-400/50 bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-400">
        Brouillon
      </span>
    );
  return <span className="text-xs text-ink-muted">À noter</span>;
}

/**
 * Liste des élèves d'une classe pour la notation d'oral. Les groupes du
 * projet déposé (auteur + coéquipiers) sont affichés en premier : un bouton
 * ouvre UNE grille pour tout le groupe. Pour les autres, un clic sur un nom
 * note cet élève seul ; les cases permettent de former un groupe (2 à
 * TAILLE_MAX_GROUPE élèves) noté en une fois sur la même grille.
 */
export function ListeElevesOral({ grilleId, eleves }: { grilleId: string; eleves: EleveOral[] }) {
  const [selection, setSelection] = useState<string[]>([]);
  const complet = selection.length >= TAILLE_MAX_GROUPE;

  function basculer(id: string) {
    setSelection((prec) =>
      prec.includes(id) ? prec.filter((x) => x !== id) : prec.length < TAILLE_MAX_GROUPE ? [...prec, id] : prec,
    );
  }

  const lienNoter = (ids: string[]) =>
    `/prof/oral/noter?grille=${grilleId}&${ids.map((id) => `eleve=${id}`).join("&")}`;
  const lienGroupe = lienNoter(selection);

  // Groupes du projet : élèves qui partagent le même dépôt (2 élèves ou plus).
  const parGroupe = new Map<string, EleveOral[]>();
  for (const e of eleves) {
    if (e.groupe) parGroupe.set(e.groupe, [...(parGroupe.get(e.groupe) ?? []), e]);
  }
  const groupes = [...parGroupe.values()].filter((g) => g.length > 1);
  const dansUnGroupe = new Set(groupes.flat().map((e) => e.id));
  const seuls = eleves.filter((e) => !dansUnGroupe.has(e.id));

  return (
    <div className="flex flex-col gap-3">
      {groupes.length > 0 && (
        <>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Groupes du projet — une seule grille par groupe
          </p>
          <ul className="flex flex-col gap-2">
            {groupes.map((groupe) => {
              const tousNotes = groupe.every((e) => e.note !== null);
              return (
                <li
                  key={groupe[0].groupe}
                  className={`item-arcade flex flex-col gap-2 p-3 ${tousNotes ? "border-emerald-400/40" : ""}`}
                >
                  <ul className="flex flex-col gap-1">
                    {groupe.map((e) => (
                      <li key={e.id} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-2 font-medium text-ink-primary">
                          {e.note !== null && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                          {e.nom}
                        </span>
                        <StatutNote note={e.note} brouillon={e.brouillon} />
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-space-border pt-2">
                    {groupe[0].depot !== undefined ? <LiensDepotEleve depot={groupe[0].depot} /> : <span />}
                    <Link
                      href={lienNoter(groupe.slice(0, TAILLE_MAX_GROUPE).map((e) => e.id))}
                      className={tousNotes ? "btn-secondary" : "btn-primary"}
                    >
                      <Users className="h-4 w-4" />
                      {tousNotes ? "Revoir la grille du groupe" : `Noter le groupe (${groupe.length})`}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
          {seuls.length > 0 && (
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">Élèves seuls</p>
          )}
        </>
      )}
      {seuls.length > 0 && (
        <p className="text-xs text-ink-muted">
          Clique sur un nom pour noter un élève seul, ou coche 2 à {TAILLE_MAX_GROUPE} élèves pour noter un
          groupe en une fois sur une seule grille.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {seuls.map((e) => {
          const coche = selection.includes(e.id);
          return (
            <li
              key={e.id}
              className={`item-arcade flex flex-wrap items-center gap-3 p-3 ${coche ? "border-neon-cyan/60" : ""}`}
            >
              <input
                type="checkbox"
                checked={coche}
                disabled={!coche && complet}
                onChange={() => basculer(e.id)}
                aria-label={`Ajouter ${e.nom} au groupe`}
                className="h-4 w-4 shrink-0 accent-[rgb(var(--neon-cyan))]"
              />
              <Link
                href={`/prof/oral/noter?grille=${grilleId}&eleve=${e.id}`}
                className="flex flex-1 items-center justify-between gap-3 hover:text-neon-cyan"
              >
                <span className="flex items-center gap-2 font-medium text-ink-primary">
                  {e.note !== null && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  {e.nom}
                </span>
                <span className="flex items-center gap-2">
                  <StatutNote note={e.note} brouillon={e.brouillon} />
                  <ChevronRight className="h-4 w-4 text-ink-muted" />
                </span>
              </Link>
              {e.depot !== undefined && (
                <div className="basis-full pl-7">
                  <LiensDepotEleve depot={e.depot} />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {selection.length > 0 && (
        <div className="card sticky bottom-3 flex flex-wrap items-center justify-between gap-3 p-3 shadow-lg">
          <p className="text-sm text-ink-secondary">
            {selection.length} élève{selection.length > 1 ? "s" : ""} sélectionné{selection.length > 1 ? "s" : ""}
            {complet && ` (maximum ${TAILLE_MAX_GROUPE})`}
          </p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setSelection([])} className="btn-secondary">
              Annuler
            </button>
            <Link href={lienGroupe} className="btn-primary">
              <Users className="h-4 w-4" />
              Noter {selection.length > 1 ? "le groupe" : "cet élève"}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
