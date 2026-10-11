"use client";

import { useEffect, useRef, useState } from "react";

/** Fait apparaître son contenu en douceur quand il entre dans l'écran (une seule fois). */
export function Revele({ children, className = "", delai = 0 }: { children: React.ReactNode; className?: string; /** Retard en millisecondes, pour décaler des cartes voisines. */ delai?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [vu, setVu] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) return setVu(true);
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) {
          setVu(true);
          observateur.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);

  return (
    <div ref={ref} className={`revele ${vu ? "revele-vu" : ""} ${className}`} style={delai ? { transitionDelay: `${delai}ms` } : undefined}>
      {children}
    </div>
  );
}

/** Captures d'écran qui se succèdent dans un cadre : l'aperçu animé du haut de la page d'accueil. */
export function CapturesAnimees({ captures }: { captures: { src: string; alt: string; titre: string }[] }) {
  const [rang, setRang] = useState(0);
  const [arrete, setArrete] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setArrete(true);
  }, []);
  useEffect(() => {
    if (arrete || captures.length < 2) return;
    const minuteur = window.setTimeout(() => setRang((r) => (r + 1) % captures.length), 4500);
    return () => window.clearTimeout(minuteur);
  }, [rang, arrete, captures.length]);

  return (
    <div className="overflow-hidden rounded-2xl border border-space-border bg-space-surface shadow-flottante" onMouseEnter={() => setArrete(true)} onMouseLeave={() => setArrete(false)}>
      <div className="flex items-center gap-1.5 border-b border-space-border px-4 py-2.5" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full bg-mod-absences" />
        <span className="h-2.5 w-2.5 rounded-full bg-mod-quiz" />
        <span className="h-2.5 w-2.5 rounded-full bg-mod-reglages" />
        <span className="ms-3 truncate text-xs font-bold text-ink-muted">{captures[rang]?.titre}</span>
      </div>
      <div className="relative aspect-[16/10]">
        {captures.map((c, i) => (
          <img key={c.src} src={c.src} alt={i === rang ? c.alt : ""} aria-hidden={i !== rang} width={1280} height={800} loading={i === 0 ? "eager" : "lazy"} className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-700 ${i === rang ? "opacity-100" : "opacity-0"}`} />
        ))}
      </div>
      <div className="flex justify-center gap-1.5 py-2.5">
        {captures.map((c, i) => (
          <button key={c.src} type="button" onClick={() => setRang(i)} aria-label={c.titre} aria-current={i === rang} className={`h-2 rounded-full transition-all ${i === rang ? "w-6 bg-vert" : "w-2 bg-space-borderlight hover:bg-vert/50"}`} />
        ))}
      </div>
    </div>
  );
}

/** Aperçu à onglets : une grande capture à la fois, choisie par son nom. */
export function CapturesOnglets({ captures, libelle }: { captures: { src: string; alt: string; titre: string }[]; libelle: string }) {
  const [rang, setRang] = useState(0);

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label={libelle} className="flex flex-wrap gap-2">
        {captures.map((c, i) => (
          <button
            key={c.src}
            type="button"
            role="tab"
            id={`apercu-onglet-${i}`}
            aria-selected={i === rang}
            aria-controls="apercu-panneau"
            onClick={() => setRang(i)}
            className={`min-h-11 rounded-full border px-4 text-sm font-bold transition-colors sm:min-h-10 ${i === rang ? "border-vert bg-vert text-accent-fg" : "border-space-border bg-space-surface text-ink-secondary hover:border-vert/50 hover:text-vert"}`}
          >
            {c.titre}
          </button>
        ))}
      </div>
      <div id="apercu-panneau" role="tabpanel" aria-labelledby={`apercu-onglet-${rang}`} className="overflow-hidden rounded-2xl border border-space-border bg-space-surface shadow-flottante">
        <div className="flex items-center gap-1.5 border-b border-space-border px-4 py-3" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-space-borderlight" />
          <span className="h-2.5 w-2.5 rounded-full bg-space-borderlight" />
          <span className="h-2.5 w-2.5 rounded-full bg-space-borderlight" />
        </div>
        <div className="relative aspect-[16/10]">
          {captures.map((c, i) => (
            <img key={c.src} src={c.src} alt={i === rang ? c.alt : ""} aria-hidden={i !== rang} width={1280} height={800} loading="lazy" className={`absolute inset-0 h-full w-full object-cover object-top transition-opacity duration-500 ${i === rang ? "opacity-100" : "opacity-0"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
