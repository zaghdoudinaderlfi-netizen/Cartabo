import { z } from "zod";
import { schema as schemaTexte, defaut as defautTexte } from "../texte/schema";

// Encadré : un texte riche (mêmes règles que l'outil Texte) dans un cadre de
// couleur, avec un titre facultatif.
export const SORTES = ["definition", "retenir", "methode", "attention"] as const;
export type SorteEncadre = (typeof SORTES)[number];

export const schema = z.object({
  sorte: z.enum(SORTES),
  /** Titre facultatif (sinon le nom de la sorte : « Définition »…). */
  titre: z.string().max(160),
  doc: schemaTexte.shape.doc,
});
export type PropsEncadre = z.infer<typeof schema>;

export const defaut = (): PropsEncadre => ({ sorte: "definition", titre: "", ...defautTexte() });
