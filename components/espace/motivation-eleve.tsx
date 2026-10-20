"use client";

import { useEffect, useState } from "react";

const DUREE_MS = 7000;

/**
 * Bulle de motivation à côté de l'avatar de l'élève : le message du jour, puis
 * les suivants en fondu. Immobile (premier message seul) si la personne a
 * demandé moins d'animations.
 */
export function MotivationEleve({ messages, etiquette }: { messages: string[]; etiquette: string }) {
  const [rang, setRang] = useState(0);
  const [anime, setAnime] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || messages.length < 2) return;
    setAnime(true);
    const minuteur = window.setInterval(() => setRang((r) => (r + 1) % messages.length), DUREE_MS);
    return () => window.clearInterval(minuteur);
  }, [messages.length]);

  return (
    <p role="status" aria-live="off" aria-label={etiquette} className="bulle-motivation relative max-w-xs rounded-2xl rounded-ss-sm bg-space-surface/95 px-4 py-2.5 text-sm font-semibold text-ink-primary shadow-flottante [text-shadow:none]" dir="auto">
      <span key={rang} className={anime ? "bulle-motivation-texte" : ""}>{messages[rang]}</span>
    </p>
  );
}
