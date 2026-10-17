import { z } from "zod";

export const CHOIX_MIN = 2;
export const CHOIX_MAX = 8;

const choix = z.object({
  id: z.string().min(1).max(16).regex(/^[\w-]+$/),
  texte: z.string().max(300),
  correct: z.boolean(),
});

export const schema = z
  .object({
    question: z.string().max(1000),
    choix: z.array(choix).min(CHOIX_MIN).max(CHOIX_MAX),
    /** Ordre des choix mélangé pour chaque élève. */
    melanger: z.boolean(),
    /** Affichée après la réponse. */
    explication: z.string().max(1000),
  })
  .refine((p) => new Set(p.choix.map((c) => c.id)).size === p.choix.length, { message: "choix en double" });
export type PropsQcm = z.infer<typeof schema>;

export const schemaReponse = z.object({ choisis: z.array(z.string().max(16)).max(CHOIX_MAX) });
export type ReponseQcm = z.infer<typeof schemaReponse>;

export const defaut = (): PropsQcm => ({
  question: "",
  choix: [
    { id: "a", texte: "", correct: true },
    { id: "b", texte: "", correct: false },
  ],
  melanger: false,
  explication: "",
});

/** Plusieurs bonnes réponses : l'élève coche des cases au lieu d'un seul bouton. */
export const plusieurs = (p: PropsQcm) => p.choix.filter((c) => c.correct).length > 1;

export function verifier(p: PropsQcm): string | null {
  if (!p.question.trim()) return "question";
  if (p.choix.some((c) => !c.texte.trim())) return "choixVide";
  if (!p.choix.some((c) => c.correct)) return "aucuneBonne";
  return null;
}

/**
 * Pour l'élève avant correction : aucune bonne réponse marquée, pas
 * d'explication. Le nombre de bonnes réponses reste connu par `multiple`, pour
 * proposer des cases à cocher.
 */
export function masquer(p: PropsQcm): PropsQcm & { multiple?: boolean } {
  return { ...p, multiple: plusieurs(p), choix: p.choix.map((c) => ({ ...c, correct: false })), explication: "" };
}
