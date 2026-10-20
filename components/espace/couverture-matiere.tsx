import { getLocale, getTranslations } from "next-intl/server";
import { Backpack, BookOpen, Code2, Cog, Feather, FlaskConical, Globe, Landmark, Leaf, Lightbulb, Music, Palette, Sigma, Volleyball, type LucideIcon } from "lucide-react";
import { couvertureDuJour, themeDeLaMatiere, type IconeCouverture, type ThemeCouverture } from "@/lib/couvertures";

const ICONES: Record<IconeCouverture, LucideIcon> = {
  calcul: Sigma,
  science: FlaskConical,
  nature: Leaf,
  engrenage: Cog,
  code: Code2,
  plume: Feather,
  livre: BookOpen,
  globe: Globe,
  monument: Landmark,
  sport: Volleyball,
  palette: Palette,
  musique: Music,
  cartable: Backpack,
};

/**
 * Couverture d'un tableau de bord ou d'un cours, aux couleurs de la matière
 * (lib/couvertures.ts) : l'image du jour (ou la photo envoyée par
 * l'établissement), un dégradé sombre sous le texte (contraste AA), la
 * salutation (`children`), un résumé (`detail`), le « Le savais-tu ? » du
 * jour et, à côté, un encart (figure du jour de l'enseignant). Le sens suit la langue ; plus basse sur téléphone ; aucune animation
 * si la personne a demandé moins d'animations.
 */
export async function CouvertureMatiere({ matiere, theme, photo, detail, compacte = false, encart, anecdote = true, children }: {
  /** Code de la matière (« MATHS », « TECHNOLOGIE »…) ; sans matière : thème général. */
  matiere?: string | null;
  theme?: ThemeCouverture;
  /** Photo de l'établissement à la place de l'image du thème. */
  photo?: string | null;
  /** Résumé sous la salutation : « 3 copies à corriger · prochain cours 10 h, 3e B ». */
  detail?: string | null;
  /** En tête d'un cours : moins haute, sans anecdote. */
  compacte?: boolean;
  /** À côté du texte (en dessous sur téléphone) : figure du jour de l'enseignant. */
  encart?: React.ReactNode;
  /** « Le savais-tu ? » du jour (non quand l'encart ou la bulle de motivation le remplace). */
  anecdote?: boolean;
  children: React.ReactNode;
}) {
  const [langue, t] = await Promise.all([getLocale(), getTranslations("commun.couverture")]);
  const l = langue === "ar" ? "ar" : "fr";
  const c = couvertureDuJour(theme ?? themeDeLaMatiere(matiere), l);
  const Icone = ICONES[c.icone];

  return (
    <section
      data-theme-couverture={c.theme}
      dir={l === "ar" ? "rtl" : "ltr"}
      lang={l}
      className="relative isolate overflow-hidden rounded-3xl shadow-flottante motion-safe:animate-fade-in-up"
      style={{ backgroundColor: c.couleur }}
    >
      <img src={photo ?? c.image.src} alt={photo ? t("photoEtablissement") : c.image.alt} className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_30%]" />
      {/* Dégradé : très sombre en bas (là où est le texte), plus léger en haut. */}
      <div aria-hidden className="couverture-matiere-voile absolute inset-0 -z-10" />
      <Icone aria-hidden strokeWidth={1.25} className="absolute -top-6 end-[-1.5rem] -z-10 h-40 w-40 text-white/15 sm:h-56 sm:w-56" />
      <div className={`flex flex-col justify-end gap-4 p-4 text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.45)] sm:flex-row sm:items-end sm:justify-between sm:p-7 ${compacte ? "min-h-[7.5rem] sm:min-h-[9rem]" : "min-h-[10rem] sm:min-h-[14rem]"}`}>
        <div className={`flex flex-col gap-2 sm:gap-3 ${encart ? "sm:max-w-[50%]" : anecdote ? "sm:max-w-[52%]" : ""}`}>
          {children}
          {detail && <p className="text-sm font-semibold text-white" dir="auto">{detail}</p>}
          {!compacte && anecdote && (
            <p className="flex items-start gap-2 text-xs text-white/90 sm:text-sm">
              <Lightbulb aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <span className="font-bold">{t("savaisTu")}</span> {c.fait}
              </span>
            </p>
          )}
        </div>
        {encart && <div className="sm:max-w-[44%] sm:flex-1">{encart}</div>}
      </div>
    </section>
  );
}
