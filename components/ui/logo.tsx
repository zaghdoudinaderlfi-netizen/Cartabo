import { useLocale } from "next-intl";

const TAILLES = {
  sm: { symbole: "h-6 w-6", texte: "text-lg" },
  md: { symbole: "h-8 w-8", texte: "text-2xl" },
  lg: { symbole: "h-12 w-12", texte: "text-4xl" },
} as const;

/**
 * Logo Cartabo : le symbole (un cartable ouvert, point couleur cuir) et le nom
 * en Bricolage Grotesque. En arabe, le nom s'écrit « كرتابو » et le symbole
 * est retourné, pour que son ouverture regarde toujours vers le texte.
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
      <svg viewBox="0 0 96 96" aria-hidden className={`${t.symbole} shrink-0`} style={arabe ? { transform: "scaleX(-1)" } : undefined}>
        <path d="M37 24 V18 a7 7 0 0 1 7 -7 h8 a7 7 0 0 1 7 7 V24" fill="none" stroke={trait} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M82 44 V42 a16 16 0 0 0 -16 -16 H30 a16 16 0 0 0 -16 16 V70 a16 16 0 0 0 16 16 H66 a16 16 0 0 0 16 -16 V68" fill="none" stroke={trait} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="82" cy="56" r="7.5" fill="rgb(var(--cuir))" />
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
