"use client";

import { useEffect, useState } from "react";

export type PhotoDeCouverture = { id: string; src: string; legende: string | null };

/** Durée d'affichage d'une photo. */
const DUREE_MS = 7000;

/**
 * Bandeau de couverture des tableaux de bord : des photos des affiches de la
 * connexion (lib/affiches.ts) se succèdent en fondu derrière la salutation
 * (`children`), avec un lent zoom et un voile qui garde le texte lisible. Le
 * défilement s'arrête tant que la souris est dessus, et ne démarre pas si la
 * personne a demandé moins d'animations. Les crédits des photos sont sur la
 * page des mentions légales.
 */
export function Couverture({ photos, children }: { photos: PhotoDeCouverture[]; children: React.ReactNode }) {
  const [rang, setRang] = useState(0);
  const [fige, setFige] = useState(false);
  const [survol, setSurvol] = useState(false);
  const total = photos.length;
  const arrete = fige || survol || total < 2;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setFige(true);
  }, []);
  useEffect(() => {
    if (arrete) return;
    const minuteur = window.setTimeout(() => setRang((r) => (r + 1) % total), DUREE_MS);
    return () => window.clearTimeout(minuteur);
  }, [rang, arrete, total]);

  const legende = photos[rang]?.legende;

  return (
    <section
      className="couverture relative isolate overflow-hidden rounded-3xl bg-vert shadow-flottante animate-fade-in-up"
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
    >
      {photos.map((p, i) => (
        <img
          key={p.id}
          src={p.src}
          alt=""
          aria-hidden
          loading={i === 0 ? "eager" : "lazy"}
          className={`couverture-photo absolute inset-0 h-full w-full object-cover object-[50%_30%] ${i === rang ? "couverture-photo-active" : ""}`}
        />
      ))}
      <div className="couverture-voile absolute inset-0" aria-hidden />
      <div className="relative flex min-h-[11rem] flex-col justify-end gap-3 p-5 text-white sm:min-h-[13rem] sm:p-7">
        {children}
        {legende && (
          <p key={legende} className="couverture-legende max-w-full truncate text-xs font-medium text-white/75" dir="auto">
            {legende}
          </p>
        )}
      </div>
    </section>
  );
}
