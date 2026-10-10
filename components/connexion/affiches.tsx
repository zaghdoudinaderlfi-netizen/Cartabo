"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Anchor, Backpack, BookOpen, Calculator, ChevronLeft, ChevronRight, Feather, FlaskConical, Globe, Heart, Landmark, Leaf, Lightbulb, Music, Pause, Play, ShieldCheck, Sigma, Star, Stethoscope, Trophy, Volleyball, type LucideIcon } from "lucide-react";
import type { Affiche } from "@/lib/affiches";

const ICONES: Record<string, LucideIcon> = {
  cartable: Backpack,
  monument: Landmark,
  formule: Sigma,
  coeur: Heart,
  medecine: Stethoscope,
  bouclier: ShieldCheck,
  astuce: Lightbulb,
  plume: Feather,
  bateau: Anchor,
  science: FlaskConical,
  livre: BookOpen,
  etoile: Star,
  globe: Globe,
  calcul: Calculator,
  nature: Leaf,
  trophee: Trophy,
  musique: Music,
  sport: Volleyball,
};
/** Durée d'affichage d'une affiche. */
const DUREE_MS = 8000;

/**
 * Affiches qui défilent sur la page de connexion : astuces, histoire, formules,
 * journées… et les photos ou animations déposées dans public/connexion/affiches/.
 * Le défilement s'arrête au survol, au clavier, sur demande (bouton pause), et
 * ne démarre pas si la personne a demandé moins d'animations.
 */
export function Affiches({ affiches }: { affiches: Affiche[] }) {
  const t = useTranslations("connexion.affiches");
  const [rang, setRang] = useState(0);
  const [pause, setPause] = useState(false);
  const [survol, setSurvol] = useState(false);
  const total = affiches.length;
  const arrete = pause || survol || total < 2;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPause(true);
  }, []);
  useEffect(() => {
    if (arrete) return;
    const minuteur = window.setTimeout(() => setRang((r) => (r + 1) % total), DUREE_MS);
    return () => window.clearTimeout(minuteur);
  }, [rang, arrete, total]);

  if (total === 0) return null;
  const aller = (r: number) => setRang((r + total) % total);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("titre")}
      className="relative h-[22rem] overflow-hidden rounded-2xl bg-vert sm:h-[26rem]"
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
      onFocus={() => setSurvol(true)}
      onBlur={() => setSurvol(false)}
    >
      {affiches.map((a, i) => {
        const Icone = ICONES[a.icone] ?? Star;
        const active = i === rang;
        return (
          <div key={a.id} role="group" aria-roledescription="slide" aria-label={t("position", { n: i + 1, total })} aria-hidden={!active} className={`affiche ${active ? "affiche-active" : ""} ${a.type === "texte" ? `affiche-${a.couleur}` : "bg-encre"}`}>
            {a.media && a.type === "video" && active && <video src={a.media} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />}
            {a.media && a.type !== "video" && <img src={a.media} alt="" loading={i === 0 ? "eager" : "lazy"} className="absolute inset-0 h-full w-full object-cover" />}
            {a.type === "texte" && a.texte && (
              <>
                {a.media && <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/10" />}
                {a.media && a.credit && <p className="absolute end-3 top-3 rounded bg-black/45 px-2 py-0.5 text-[10px] text-white/90" dir="ltr">{a.credit}</p>}
                {!a.media && (
                  <>
                    <Icone className="affiche-icone absolute -end-6 -top-6 h-56 w-56 text-white/10" strokeWidth={1} aria-hidden />
                    <span className="absolute -bottom-16 -start-16 h-56 w-56 rounded-full bg-white/10" aria-hidden />
                  </>
                )}
                <div className="affiche-contenu relative flex h-full flex-col justify-end gap-3 p-6 pb-16 text-white sm:p-10 sm:pb-16">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20">
                    <Icone className="h-8 w-8" strokeWidth={1.75} aria-hidden />
                  </span>
                  {a.texte.surtitre && <p className="text-xs font-bold uppercase tracking-wider text-white/85">{a.texte.surtitre}</p>}
                  <p className="font-heading text-2xl font-extrabold leading-tight sm:text-3xl" style={{ letterSpacing: "-0.02em" }} dir="auto">{a.texte.titre}</p>
                  {a.texte.texte && <p className="max-w-xl text-sm leading-relaxed text-white/90 sm:text-base" dir="auto">{a.texte.texte}</p>}
                </div>
              </>
            )}
          </div>
        );
      })}

      {total > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 p-3 sm:px-6">
          <button type="button" onClick={() => setPause((p) => !p)} aria-label={t(pause ? "reprendre" : "pause")} title={t(pause ? "reprendre" : "pause")} className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/40">
            {pause ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
          </button>
          <div className="flex flex-1 items-center gap-1.5" aria-hidden>
            {affiches.map((a, i) => (
              <button key={a.id} type="button" tabIndex={-1} onClick={() => aller(i)} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/30">
                {i < rang && <span className="block h-full w-full bg-white" />}
                {i === rang && <span key={`${rang}-${arrete}`} className={`block h-full w-full bg-white ${arrete ? "" : "affiche-barre"}`} style={{ animationDuration: `${DUREE_MS}ms` }} />}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => aller(rang - 1)} aria-label={t("precedente")} title={t("precedente")} className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/40">
            <ChevronLeft className="h-5 w-5 rtl:rotate-180" aria-hidden />
          </button>
          <button type="button" onClick={() => aller(rang + 1)} aria-label={t("suivante")} title={t("suivante")} className="flex h-9 w-9 items-center justify-center rounded-full bg-black/25 text-white hover:bg-black/40">
            <ChevronRight className="h-5 w-5 rtl:rotate-180" aria-hidden />
          </button>
        </div>
      )}
    </section>
  );
}
