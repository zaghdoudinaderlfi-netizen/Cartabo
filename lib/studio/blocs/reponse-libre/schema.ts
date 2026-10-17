import { z } from "zod";

// Réponse libre, corrigée par l'enseignant (pas de correction automatique).
export const schema = z.object({
  consigne: z.string().max(2000),
  format: z.enum(["courte", "longue"]),
  /** Points de la question, pour la correction par l'enseignant. */
  bareme: z.number().int().min(0).max(100),
});
export type PropsReponseLibre = z.infer<typeof schema>;

export const schemaReponse = z.object({ texte: z.string().max(20000) });
export type ReponseLibre = z.infer<typeof schemaReponse>;

export const defaut = (): PropsReponseLibre => ({ consigne: "", format: "longue", bareme: 1 });

export function verifier(p: PropsReponseLibre): string | null {
  return p.consigne.trim() ? null : "consigne";
}
