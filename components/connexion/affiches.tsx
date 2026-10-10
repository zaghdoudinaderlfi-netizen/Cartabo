"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Anchor, Backpack, BookOpen, Calculator, Feather, FlaskConical, Globe, Heart, Landmark, Leaf, Lightbulb, Music, ShieldCheck, Sigma, Star, Stethoscope, Trophy, Volleyball, type LucideIcon } from "lucide-react";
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
 * Affiches de la page de connexion : une bannière qui change toute seule, sans
 * bouton. Trois affiches tirées au sort par la page (lib/affiches.ts) se
 * succèdent en fondu ; la photo avance lentement, de fins traits disent où
 * l'on en est. Le défilement s'arrête tant que la souris ou le clavier est
 * dessus, et ne démarre pas si la personne a demandé moins d'animations.
 * Les crédits des photos sont sur la page des mentions légales.
 */
export function Affiches({ affiches }: { affiches: Affiche[] }) {
  const t = useTranslations("connexion.affiches");
  const [rang, setRang] = useState(0);
  const [fige, setFige] = useState(false);
  const [survol, setSurvol] = useState(false);
  const total = affiches.length;
  const arrete = fige || survol || total < 2;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setFige(true);
  }, []);
  useEffect(() => {
    if (arrete) return;
    const minuteur = window.setTimeout(() => setRang((r) => (r + 1) % total), DUREE_MS);
    return () => window.clearTimeout(minuteur);
  }, [rang, arrete, total]);

  if (total === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("titre")}
      className="relative h-[24rem] overflow-hidden rounded-3xl bg-vert shadow-flottante sm:h-[30rem]"
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
    >
      {affiches.map((a, i) => {
        const Icone = ICONES[a.icone] ?? Star;
        const active = i === rang;
        return (
          <div key={a.id} role="group" aria-roledescription="slide" aria-label={t("position", { n: i + 1, total })} aria-hidden={!active} className={`affiche ${active ? "affiche-active" : ""} ${a.type === "texte" ? `affiche-${a.couleur}` : "bg-encre"}`}>
            {a.media && a.type === "video" && active && <video src={a.media} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />}
            {a.media && a.type !== "video" && <img src={a.media} alt="" loading={i === 0 ? "eager" : "lazy"} className="affiche-photo absolute inset-0 h-full w-full object-cover" />}
            {a.type === "texte" && a.texte && (
              <>
                {a.media ? (
                  <div className="affiche-voile absolute inset-0" />
                ) : (
                  <>
                    <Icone className="affiche-icone absolute -end-6 -top-6 h-56 w-56 text-white/10" strokeWidth={1} aria-hidden />
                    <span className="absolute -bottom-16 -start-16 h-56 w-56 rounded-full bg-white/10" aria-hidden />
                  </>
                )}
                <div className="affiche-contenu relative flex h-full flex-col justify-end gap-3 p-6 pb-10 text-white sm:p-10 sm:pb-12">
                  <p className="flex w-fit items-center gap-2 rounded-full border border-white/25 bg-white/15 py-1.5 pe-4 ps-2 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full affiche-${a.couleur}`}>
                      <Icone className="h-4 w-4" strokeWidth={2} aria-hidden />
                    </span>
                    {a.texte.surtitre}
                  </p>
                  <p className="max-w-2xl font-heading text-3xl font-extrabold leading-[1.1] sm:text-[2.5rem]" style={{ letterSpacing: "-0.025em", textWrap: "balance" }} dir="auto">{a.texte.titre}</p>
                  {a.texte.texte && <p className="max-w-xl text-sm leading-relaxed text-white/90 sm:text-base" dir="auto">{a.texte.texte}</p>}
                </div>
              </>
            )}
          </div>
        );
      })}

      {/* Où l'on en est : de simples traits, sans bouton. */}
      {total > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex gap-1.5 px-6 pb-4 sm:px-10 sm:pb-5" aria-hidden>
          {affiches.map((a, i) => (
            <span key={a.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25">
              {i < rang && <span className="block h-full w-full bg-white/90" />}
              {i === rang && <span key={`${rang}-${arrete}`} className={`block h-full w-full bg-white/90 ${arrete ? "" : "affiche-barre"}`} style={{ animationDuration: `${DUREE_MS}ms` }} />}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
