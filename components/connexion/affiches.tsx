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
 * Affiches de la page de connexion : comme à l'arrivée sur Pronote, elles
 * remplissent la scène et défilent toutes seules derrière la fenêtre de
 * connexion (`children`), sans bouton ni repère de progression. La photo d'une
 * affiche est floutée en fond et montrée nette dans un cadre, à côté de la
 * fenêtre sur ordinateur, au-dessus sur téléphone : la fenêtre n'en cache rien.
 * Trois affiches tirées au sort par la page
 * (lib/affiches.ts) se succèdent en fondu ; la photo avance lentement. Le
 * défilement s'arrête tant que la souris est dessus, et ne démarre pas si la
 * personne a demandé moins d'animations.
 * Les crédits des photos sont sur la page des mentions légales.
 */
export function Affiches({ affiches, children }: { affiches: Affiche[]; children: React.ReactNode }) {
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

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t("titre")}
      className="relative isolate flex flex-1 overflow-hidden bg-vert"
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
    >
      {/* Chaque affiche remplit la scène, derrière la fenêtre de connexion : sa photo floutée (ou sa couleur)
          en fond, et, dans le cadre resté libre, la photo nette avec son texte. */}
      {affiches.map((a, i) => {
        const Icone = ICONES[a.icone] ?? Star;
        const active = i === rang;
        const photo = a.media && a.type !== "video" ? a.media : null;
        return (
          <div key={a.id} role="group" aria-roledescription="slide" aria-label={t("position", { n: i + 1, total })} aria-hidden={!active} className={`affiche ${active ? "affiche-active" : ""} ${a.type === "texte" ? `affiche-${a.couleur}` : "bg-encre"}`}>
            {photo && <img src={photo} alt="" loading={i === 0 ? "eager" : "lazy"} className="affiche-fond absolute inset-0 h-full w-full object-cover" />}
            {a.type === "texte" && !a.media && (
              <>
                <Icone className="affiche-icone absolute -end-6 -top-6 h-56 w-56 text-white/10" strokeWidth={1} aria-hidden />
                <span className="absolute -bottom-16 -start-16 h-56 w-56 rounded-full bg-white/10" aria-hidden />
              </>
            )}
            <div className={`affiche-cadre ${a.media ? "bg-encre shadow-flottante" : ""}`}>
              {a.media && a.type === "video" && active && <video src={a.media} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover" />}
              {photo && <img src={photo} alt="" loading={i === 0 ? "eager" : "lazy"} className="affiche-photo absolute inset-0 h-full w-full object-cover" />}
              {a.type === "texte" && a.texte && (
                <>
                  {a.media && <div className="affiche-voile absolute inset-0" />}
                  <div className={`affiche-contenu relative flex h-full flex-col justify-end gap-3 text-white ${a.media ? "p-5 sm:p-8" : "pb-2 lg:justify-center lg:pb-0"}`}>
                    <p className="flex w-fit items-center gap-2 rounded-full border border-white/25 bg-white/15 py-1.5 pe-4 ps-2 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
                      <span className={`flex h-7 w-7 items-center justify-center rounded-full affiche-${a.couleur}`}>
                        <Icone className="h-4 w-4" strokeWidth={2} aria-hidden />
                      </span>
                      {a.texte.surtitre}
                    </p>
                    <p className="ltr:text-left rtl:text-right max-w-2xl font-heading text-2xl font-extrabold leading-[1.1] sm:text-3xl lg:text-[2.5rem]" style={{ letterSpacing: "-0.025em", textWrap: "balance" }} dir="auto">{a.texte.titre}</p>
                    {a.texte.texte && <p className="ltr:text-left rtl:text-right line-clamp-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base lg:line-clamp-none" dir="auto">{a.texte.texte}</p>}
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })}

      {/* La fenêtre de connexion, devant les affiches. */}
      <div className="relative z-10 mx-auto flex w-full max-w-6xl items-end justify-center px-4 pb-6 pt-[18.5rem] sm:px-6 lg:items-center lg:justify-end lg:py-10">{children}</div>
    </section>
  );
}
