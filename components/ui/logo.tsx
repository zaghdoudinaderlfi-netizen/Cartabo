import { useLocale } from "next-intl";

const TAILLES = {
  sm: { symbole: "h-6 w-6", texte: "text-lg" },
  md: { symbole: "h-8 w-8", texte: "text-2xl" },
  lg: { symbole: "h-12 w-12", texte: "text-4xl" },
} as const;

/**
 * Logo Cartabo : le symbole (un cartable plein, rabat fermé par un fermoir
 * couleur cuir) et le nom en Bricolage Grotesque. En arabe, le nom s'écrit
 * « كرتابو » ; le symbole est symétrique, il ne se retourne pas.
 */
export function Logo({
  variante = "couleur",
  taille = "md",
  className = "",
}: {
  variante?: "couleur" | "blanc" | "symbole-seul";
  taille?: keyof typeof TAILLES;
  className?: string;
}) {
  const arabe = useLocale() === "ar";
  const trait = variante === "blanc" ? "#F6F1E7" : "rgb(var(--vert))";
  const t = TAILLES[taille];

  return (
    <span className={`inline-flex items-center gap-2 ${className}`} role="img" aria-label={arabe ? "كرتابو" : "Cartabo"}>
      <svg viewBox="0 0 96 96" aria-hidden className={`${t.symbole} shrink-0`}>
        <path d="M37 24 V20 a8 8 0 0 1 8 -8 h6 a8 8 0 0 1 8 8 V24" fill="none" stroke={trait} strokeWidth="7" strokeLinecap="round" />
        <path d="M28 22 H68 a14 14 0 0 1 14 14 V45 a12 12 0 0 1 -12 12 H26 a12 12 0 0 1 -12 -12 V36 a14 14 0 0 1 14 -14 z" fill={trait} />
        <path d="M14 57.04 A17 17 0 0 0 26 62 H70 A17 17 0 0 0 82 57.04 V76 a14 14 0 0 1 -14 14 H28 a14 14 0 0 1 -14 -14 z" fill={trait} />
        <rect x="41" y="49" width="14" height="22" rx="7" fill="rgb(var(--cuir))" />
      </svg>
      {variante !== "symbole-seul" && (
        <span
          aria-hidden
          className={`font-heading font-extrabold leading-none ${t.texte}`}
          style={{ color: trait, letterSpacing: arabe ? 0 : "-0.03em" }}
        >
          {arabe ? "كرتابو" : "cartabo"}
        </span>
      )}
    </span>
  );
}
