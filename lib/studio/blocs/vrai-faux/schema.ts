import { z } from "zod";

// Vrai ou faux, avec une justification facultative demandée à l'élève.
export const schema = z.object({
  affirmation: z.string().max(1000),
  /** La bonne réponse. */
  vrai: z.boolean(),
  /** L'élève justifie sa réponse (lue par l'enseignant, sans point automatique). */
  justification: z.boolean(),
  explication: z.string().max(1000),
});
export type PropsVraiFaux = z.infer<typeof schema>;

export const schemaReponse = z.object({ valeur: z.boolean().nullable(), justification: z.string().max(4000) });
export type ReponseVraiFaux = z.infer<typeof schemaReponse>;

export const defaut = (): PropsVraiFaux => ({ affirmation: "", vrai: true, justification: false, explication: "" });

export const verifier = (p: PropsVraiFaux) => (p.affirmation.trim() ? null : "affirmation");

/** Pour l'élève avant correction : la bonne réponse n'est pas envoyée (toujours « vrai »), ni l'explication. */
export const masquer = (p: PropsVraiFaux): PropsVraiFaux => ({ ...p, vrai: true, explication: "" });
