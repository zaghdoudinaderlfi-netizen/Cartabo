import { z } from "zod";
import { MOTIF_ID_PAGE } from "@/lib/cours-html/catalogue-regles";

// Page de la bibliothèque officielle (cours HTML de Nadtech, contenu/cours/),
// affichée dans un cadre isolé. La page n'est servie qu'aux établissements à
// qui l'administrateur de la plateforme l'a ouverte.
export const HAUTEURS = [480, 720, 960, 1200] as const;

export const schema = z.object({
  page: z.union([z.literal(""), z.string().regex(MOTIF_ID_PAGE)]),
  /** « auto » : la langue du cours ; sinon la version imposée par l'enseignant. */
  languePage: z.enum(["auto", "fr", "ar"]),
  hauteur: z.number().int().min(320).max(2000),
});
export type PropsBibliotheque = z.infer<typeof schema>;

export const defaut = (): PropsBibliotheque => ({ page: "", languePage: "auto", hauteur: 720 });

export function verifier(p: PropsBibliotheque): string | null {
  return p.page ? null : "page";
}
