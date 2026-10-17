import { z } from "zod";
import { schemaChemin } from "../../medias";

export const LARGEURS = ["petite", "moyenne", "pleine"] as const;

export const schema = z.object({
  chemin: schemaChemin,
  /** Texte alternatif, lu par les lecteurs d'écran : obligatoire pour publier. */
  alt: z.string().max(300),
  legende: z.string().max(300),
  largeur: z.enum(LARGEURS),
});
export type PropsImage = z.infer<typeof schema>;

export const defaut = (): PropsImage => ({ chemin: "", alt: "", legende: "", largeur: "pleine" });

export function verifier(p: PropsImage): string | null {
  if (!p.chemin) return "imageManquante";
  if (!p.alt.trim()) return "altManquant";
  return null;
}

export const medias = (p: PropsImage) => (p.chemin ? [p.chemin] : []);
