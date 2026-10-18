"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Eraser, Loader2, Play, Undo2 } from "lucide-react";
import { executerAvecEntrees } from "../python/moteur";
import { CODE_MAX } from "./schema";

// Zones du document à compléter qui demandent plus qu'un champ : choix
// multiple, dessin et code Python. Elles occupent exactement le rectangle posé
// par l'enseignant (repère de 1000 unités de large, voir schema.ts).

/** Choix multiple : une case par choix proposé, plusieurs peuvent être cochées. */
export function ZoneChoix({ options, valeur, actif, libelle, bord, onChange }: {
  options: string[];
  valeur: string[];
  actif: boolean;
  libelle: string;
  bord: string;
  onChange: (v: string[]) => void;
}) {
  return (
    <fieldset aria-label={libelle} className={`flex h-full w-full flex-col gap-1 overflow-y-auto rounded-md border-2 p-1 text-[18px] text-encre ${bord}`}>
      {options.filter((o) => o.trim()).map((o) => (
        <label key={o} className="flex min-h-[32px] cursor-pointer items-center gap-2 leading-tight" dir="auto">
          <input type="checkbox" checked={valeur.includes(o)} disabled={!actif} onChange={(e) => onChange(e.target.checked ? [...valeur, o] : valeur.filter((x) => x !== o))} className="h-6 w-6 shrink-0 accent-[rgb(var(--vert))]" />
          {o}
        </label>
      ))}
    </fieldset>
  );
}

/** Dessin : l'élève trace au doigt ou à la souris dans la zone. Traits en coordonnées de la zone (0 à 1000 en largeur). */
export function ZoneDessin({ traits, actif, libelle, bord, largeur, hauteur, onChange }: {
  traits: number[][];
  actif: boolean;
  libelle: string;
  bord: string;
  /** Taille de la zone dans le repère de la page. */
  largeur: number;
  hauteur: number;
  onChange: (traits: number[][]) => void;
}) {
  const t = useTranslations("studio.blocs.document");
  const [enCours, setEnCours] = useState<number[] | null>(null);
  const surface = useRef<SVGSVGElement>(null);
  const hauteurUnites = (1000 * hauteur) / largeur;
  const point = (e: React.PointerEvent) => {
    const r = surface.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * hauteurUnites)];
  };
  const chemin = (pts: number[]) => pts.reduce((d, v, i) => (i % 2 === 0 ? `${d}${i === 0 ? "M" : " L"}${v}` : `${d},${v}`), "");
  const finir = () => {
    if (enCours && enCours.length >= 2) onChange([...traits, enCours.length === 2 ? [...enCours, enCours[0] + 1, enCours[1]] : enCours].slice(-200));
    setEnCours(null);
  };

  return (
    <div className={`relative h-full w-full overflow-hidden rounded-md border-2 bg-white ${bord}`}>
      <svg
        ref={surface}
        role="img"
        aria-label={libelle}
        viewBox={`0 0 1000 ${hauteurUnites}`}
        preserveAspectRatio="none"
        className={`h-full w-full ${actif ? "cursor-crosshair touch-none" : ""}`}
        onPointerDown={(e) => {
          if (!actif) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setEnCours(point(e));
        }}
        onPointerMove={(e) => enCours && enCours.length < 2000 && setEnCours([...enCours, ...point(e)])}
        onPointerUp={finir}
        onPointerCancel={finir}
      >
        {[...traits, ...(enCours ? [enCours] : [])].map((pts, i) => (
          <path key={i} d={chemin(pts)} fill="none" stroke="#1F4D3A" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 3 }} />
        ))}
      </svg>
      {actif && traits.length > 0 && (
        <div className="absolute end-1 top-1 flex gap-1">
          <button type="button" onClick={() => onChange(traits.slice(0, -1))} aria-label={t("annulerTrait")} title={t("annulerTrait")} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-ink-secondary shadow-sm hover:text-vert">
            <Undo2 className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
          </button>
          <button type="button" onClick={() => onChange([])} aria-label={t("effacerDessin")} title={t("effacerDessin")} className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-ink-secondary shadow-sm hover:text-erreur-texte">
            <Eraser className="h-4 w-4" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

/** Les classes de bordure seulement (le fond sombre de l'éditeur de code reste lisible). */
const sansFond = (classes: string) => classes.split(" ").filter((c) => !c.startsWith("bg-")).join(" ");

/** Code Python : l'élève écrit et lance son programme ; ce qu'il affiche apparaît sous la zone. */
export function ZoneCode({ valeur, actif, libelle, bord, onChange }: {
  valeur: string;
  actif: boolean;
  libelle: string;
  bord: string;
  onChange: (v: string) => void;
}) {
  const t = useTranslations("studio.blocs.document");
  const [sortie, setSortie] = useState<string | null>(null);
  const [lance, setLance] = useState(false);
  const lancer = async () => {
    setLance(true);
    try {
      const { resultat, sortie: texte } = await executerAvecEntrees(valeur, "", 5);
      setSortie(resultat.ok ? texte || t("codeSansSortie") : `${texte}${resultat.message}`);
    } catch {
      setSortie(t("codeErreur"));
    } finally {
      setLance(false);
    }
  };
  return (
    <div className="relative h-full w-full">
      <textarea
        value={valeur}
        disabled={!actif}
        spellCheck={false}
        maxLength={CODE_MAX}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Tab insère une indentation (indispensable en Python).
          if (e.key !== "Tab" || e.shiftKey) return;
          e.preventDefault();
          const c = e.currentTarget;
          const debut = c.selectionStart;
          onChange(`${valeur.slice(0, debut)}    ${valeur.slice(c.selectionEnd)}`);
          requestAnimationFrame(() => c.setSelectionRange(debut + 4, debut + 4));
        }}
        aria-label={libelle}
        dir="ltr"
        className={`h-full w-full resize-none rounded-md border-2 bg-[#1b2421] p-2 pe-11 font-mono text-[15px] leading-snug text-[#e8f0ea] ${sansFond(bord)}`}
      />
      <button type="button" onClick={() => void lancer()} disabled={lance || !valeur.trim()} aria-label={t("lancerCode")} title={t("lancerCode")} className="absolute end-1 top-1 flex h-9 w-9 items-center justify-center rounded-lg bg-vert text-craie disabled:opacity-50">
        {lance ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
      </button>
      {sortie !== null && (
        <pre role="status" className="absolute left-0 top-full z-10 mt-1 max-h-60 w-full overflow-auto whitespace-pre-wrap rounded-md border border-space-border bg-space-surface p-2 font-mono text-[14px] text-ink-primary shadow-flottante" dir="ltr">
          <button type="button" onClick={() => setSortie(null)} aria-label={t("fermerSortie")} className="float-right ms-2 text-ink-muted hover:text-ink-primary">×</button>
          {sortie}
        </pre>
      )}
    </div>
  );
}
