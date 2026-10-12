import { initiales } from "@/lib/initiales";

const TAILLES = { xs: "h-6 w-6 text-[10px]", sm: "h-8 w-8 text-xs", md: "h-10 w-10 text-sm", lg: "h-16 w-16 text-xl", xl: "h-28 w-28 text-4xl" } as const;

/**
 * Monogramme : les initiales d'un établissement sur un carré vert tableau, ou
 * celles d'une personne sur un cercle sauge. Purement décoratif : le nom est
 * toujours écrit à côté.
 */
export function Monogramme({ nom, forme = "personne", taille = "sm", className = "" }: { nom: string; forme?: "personne" | "etablissement"; taille?: keyof typeof TAILLES; className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center font-heading font-bold ${TAILLES[taille]} ${
        forme === "etablissement" ? "rounded-lg bg-vert text-accent-fg" : "rounded-full bg-sauge text-vert"
      } ${className}`}
    >
      {initiales(nom)}
    </span>
  );
}
