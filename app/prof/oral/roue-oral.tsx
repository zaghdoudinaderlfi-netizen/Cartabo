"use client";

import { useState } from "react";
import Link from "next/link";
import { Dices, RotateCcw, Undo2 } from "lucide-react";
import { TAILLE_MAX_GROUPE } from "@/lib/grilles-oral";
import type { EntreeRoue } from "@/lib/evaluation-orale";

export type { EntreeRoue };

type Mode = "groupes" | "eleves";

const COULEURS = ["#7c3aed", "#0e7490", "#db2777", "#2563eb", "#059669", "#d97706", "#9333ea", "#dc2626"];
const TOURS = 6;
const DUREE_MS = 4500;

function tirageAleatoire(max: number): number {
  const tableau = new Uint32Array(1);
  crypto.getRandomValues(tableau);
  return tableau[0] % max;
}

function abreger(texte: string, max: number): string {
  return texte.length > max ? `${texte.slice(0, max - 1)}…` : texte;
}

// Part de roue de l'angle a0 à a1 (degrés, 0 = en haut, sens horaire).
function cheminPart(a0: number, a1: number, r: number): string {
  const point = (a: number) => {
    const rad = ((a - 90) * Math.PI) / 180;
    return `${r + r * Math.cos(rad)} ${r + r * Math.sin(rad)}`;
  };
  return `M ${r} ${r} L ${point(a0)} A ${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${point(a1)} Z`;
}

/**
 * Roue de la chance pour désigner qui passe à l'oral : soit les groupes du
 * projet (d'après les dépôts), soit les élèves de la classe un par un. Ceux
 * qui ont déjà une note (ou un brouillon) sont retirés d'office ; chaque
 * tirage retire le gagnant précédent, qu'on peut remettre d'un clic.
 * Sans grille (`grilleId` null), pas de lien « Noter ».
 */
export function RoueOral({
  grilleId,
  groupes,
  eleves,
}: {
  grilleId: string | null;
  groupes: EntreeRoue[] | null;
  eleves: EntreeRoue[];
}) {
  const [mode, setMode] = useState<Mode>(groupes ? "groupes" : "eleves");
  const entrees = mode === "groupes" && groupes ? groupes : eleves;
  const [retires, setRetires] = useState<Record<Mode, string[]>>(() => ({
    groupes: (groupes ?? []).filter((e) => e.dejaPasse).map((e) => e.cle),
    eleves: eleves.filter((e) => e.dejaPasse).map((e) => e.cle),
  }));
  const [rotation, setRotation] = useState(0);
  const [enCours, setEnCours] = useState(false);
  // Durée de la rotation en cours (courte si l'utilisateur limite les animations).
  const [duree, setDuree] = useState(DUREE_MS);
  const [gagnant, setGagnant] = useState<EntreeRoue | null>(null);

  const retiresMode = retires[mode];
  const pool = entrees.filter((e) => !retiresMode.includes(e.cle));
  const part = pool.length > 0 ? 360 / pool.length : 360;
  const taillePolice = pool.length > 24 ? 9 : pool.length > 14 ? 11 : 13;

  function changerMode(m: Mode) {
    if (enCours) return;
    setMode(m);
    setGagnant(null);
  }

  function lancer() {
    if (enCours) return;
    // Le gagnant précédent sort de la roue avant le nouveau tirage.
    const restants = gagnant ? pool.filter((e) => e.cle !== gagnant.cle) : pool;
    if (gagnant) setRetires((r) => ({ ...r, [mode]: [...r[mode], gagnant.cle] }));
    setGagnant(null);
    if (restants.length === 0) return;

    const index = tirageAleatoire(restants.length);
    const angle = 360 / restants.length;
    // Décalage aléatoire dans la part, sans toucher les bords.
    const decalage = angle * (0.15 + 0.7 * (tirageAleatoire(1000) / 1000));
    const cible = 360 - (index * angle + decalage);
    const base = rotation - (rotation % 360);
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const d = reduit ? 600 : DUREE_MS;
    setDuree(d);
    setRotation(base + (reduit ? 360 : TOURS * 360) + cible);
    setEnCours(true);
    window.setTimeout(() => {
      setEnCours(false);
      setGagnant(restants[index]);
    }, d);
  }

  function remettre(cle: string) {
    if (enCours) return;
    setRetires((r) => ({ ...r, [mode]: r[mode].filter((c) => c !== cle) }));
  }

  function reinitialiser() {
    if (enCours) return;
    setRetires((r) => ({ ...r, [mode]: entrees.filter((e) => e.dejaPasse).map((e) => e.cle) }));
    setGagnant(null);
  }

  const lienNoter =
    gagnant && grilleId
    ? `/prof/oral/noter?grille=${grilleId}&${gagnant.eleveIds
        .slice(0, TAILLE_MAX_GROUPE)
        .map((id) => `eleve=${id}`)
        .join("&")}`
    : null;
  const retiresListe = entrees.filter((e) => retiresMode.includes(e.cle));

  return (
    <div className="flex flex-col gap-4">
      {groupes && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => changerMode("groupes")}
            className={mode === "groupes" ? "btn-primary" : "btn-secondary"}
          >
            Groupes du projet
          </button>
          <button
            type="button"
            onClick={() => changerMode("eleves")}
            className={mode === "eleves" ? "btn-primary" : "btn-secondary"}
          >
            Élèves de la classe
          </button>
        </div>
      )}

      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <div className="relative w-full max-w-[320px] shrink-0">
          {/* Flèche fixe en haut : désigne la part gagnante. */}
          <div
            aria-hidden
            className="absolute left-1/2 top-[-6px] z-10 h-0 w-0 -translate-x-1/2 border-x-[12px] border-t-[20px] border-x-transparent border-t-amber-400 drop-shadow"
          />
          <svg
            viewBox="0 0 300 300"
            className="w-full rounded-full shadow-glow-violet"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: enCours ? `transform ${duree}ms cubic-bezier(0.15, 0.7, 0.1, 1)` : "none",
            }}
            role="img"
            aria-label={`Roue de tirage : ${pool.length} ${mode === "groupes" ? "groupe(s)" : "élève(s)"}`}
          >
            {pool.length === 0 ? (
              <circle cx="150" cy="150" r="150" fill="rgb(var(--neon-violet) / 0.15)" />
            ) : pool.length === 1 ? (
              <circle cx="150" cy="150" r="150" fill={COULEURS[0]} />
            ) : (
              pool.map((e, i) => (
                <path
                  key={e.cle}
                  d={cheminPart(i * part, (i + 1) * part, 150)}
                  fill={COULEURS[i % COULEURS.length]}
                  stroke="white"
                  strokeWidth="1"
                />
              ))
            )}
            {pool.map((e, i) => (
              <text
                key={e.cle}
                x="150"
                y="150"
                transform={`rotate(${(i + 0.5) * part - 90} 150 150) translate(${pool.length === 1 ? 0 : 28} 0)`}
                dominantBaseline="middle"
                textAnchor={pool.length === 1 ? "middle" : "start"}
                fill="white"
                fontSize={taillePolice}
                fontWeight="600"
              >
                {abreger(e.court, pool.length > 14 ? 16 : 18)}
              </text>
            ))}
            <circle cx="150" cy="150" r="18" fill="white" stroke="#7c3aed" strokeWidth="3" />
          </svg>
        </div>

        <div className="flex w-full flex-col gap-3">
          <button
            type="button"
            onClick={lancer}
            disabled={enCours || pool.length === 0 || (pool.length === 1 && gagnant !== null)}
            className="btn-primary w-fit"
          >
            <Dices className="h-4 w-4" />
            {enCours ? "La roue tourne…" : gagnant ? "Tirer le suivant" : "Lancer la roue"}
          </button>
          <p className="text-xs text-ink-muted">
            {pool.length} {mode === "groupes" ? "groupe" : "élève"}
            {pool.length > 1 ? "s" : ""} dans la roue
          </p>

          {gagnant && (
            <div className="rounded-xl border border-amber-400/50 bg-amber-400/10 p-4 animate-fade-in-up" aria-live="polite">
              <p className="eyebrow">À l&apos;oral</p>
              <p className="font-heading text-xl font-bold text-ink-primary">{gagnant.label}</p>
              {lienNoter && (
                <Link href={lienNoter} className="btn-primary mt-3 w-fit">
                  Noter {gagnant.eleveIds.length > 1 ? "ce groupe" : "cet élève"}
                </Link>
              )}
            </div>
          )}
          {!gagnant && pool.length === 0 && (
            <p className="text-sm text-emerald-400">Tout le monde est passé 🎉</p>
          )}

          {retiresListe.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink-secondary">Déjà passés ou tirés (clic pour remettre)</p>
                <button type="button" onClick={reinitialiser} className="inline-flex items-center gap-1 text-xs text-neon-cyan hover:underline">
                  <RotateCcw className="h-3 w-3" />
                  Réinitialiser
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {retiresListe.map((e) => (
                  <button
                    key={e.cle}
                    type="button"
                    onClick={() => remettre(e.cle)}
                    title="Remettre dans la roue"
                    className="inline-flex items-center gap-1 rounded-full border border-space-border bg-space-surface2/50 px-2 py-0.5 text-xs text-ink-muted hover:border-neon-cyan/50 hover:text-ink-primary"
                  >
                    <Undo2 className="h-3 w-3" />
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
