import { z } from "zod";

export const schema = z.object({
  texte: z.string().max(200),
  niveau: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});
export type PropsTitre = z.infer<typeof schema>;

export const defaut = (): PropsTitre => ({ texte: "", niveau: 2 });
