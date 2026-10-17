"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play, RotateCcw, Timer } from "lucide-react";
import type { ViewerProps } from "../types";
import { dureeSecondes, type PropsMinuteur } from "./schema";

/** Compte à rebours visible ; un tiers de temps en plus pour l'élève qui a l'aménagement « temps majoré ». */
export function Viewer({ props, tiersTemps }: ViewerProps<PropsMinuteur>) {
  const t = useTranslations("studio.blocs.minuteur");
  const total = dureeSecondes(props.minutes, !!tiersTemps);
  const [reste, setReste] = useState(total);
  const [marche, setMarche] = useState(false);

  useEffect(() => setReste(total), [total]);
  useEffect(() => {
    if (!marche) return;
    const fin = Date.now() + reste * 1000;
    const id = window.setInterval(() => {
      const r = Math.max(0, Math.round((fin - Date.now()) / 1000));
      setReste(r);
      if (r === 0) setMarche(false);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la fin est fixée au départ ; `reste` change à chaque seconde
  }, [marche]);

  const mm = `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, "0")}`;
  const fini = reste === 0;
  return (
    <div className={`flex flex-wrap items-center gap-4 rounded-2xl border-2 p-4 ${fini ? "border-erreur-texte bg-erreur-fond" : "border-space-border"}`}>
      <Timer className={`h-8 w-8 ${fini ? "text-erreur-texte" : "text-vert"}`} aria-hidden />
      <div className="min-w-0 flex-1">
        {props.titre && <p className="font-heading font-bold text-ink-primary" dir="auto">{props.titre}</p>}
        <p role="timer" aria-live={fini ? "assertive" : "off"} className="font-heading text-4xl font-extrabold tabular-nums text-ink-primary">{fini ? t("fini") : mm}</p>
        {tiersTemps && <p className="text-xs font-semibold text-ink-muted">{t("tiersTemps")}</p>}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={() => setMarche(!marche)} disabled={fini} className="btn-primary min-h-11">
          {marche ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}
          {t(marche ? "pause" : reste === total ? "demarrer" : "reprendre")}
        </button>
        <button type="button" onClick={() => { setMarche(false); setReste(total); }} aria-label={t("recommencer")} title={t("recommencer")} className="btn-secondary min-h-11"><RotateCcw className="h-4 w-4" aria-hidden /></button>
      </div>
    </div>
  );
}
