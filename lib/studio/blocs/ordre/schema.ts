import { z } from "zod";
import { melanger } from "../hasard";

// Remettre dans l'ordre (étapes, chronologie, algorithme). L'enseignant écrit
// les éléments dans le bon ordre ; l'élève les reçoit mélangés.
export const ELEMENTS_MAX = 12;

export const schema = z
  .object({
    consigne: z.string().max(1000),
    elements: z.array(z.object({ id: z.string().regex(/^[a-z0-9]{1,8}$/), texte: z.string().max(300) })).min(2).max(ELEMENTS_MAX),
  })
  .refine((p) => new Set(p.elements.map((e) => e.id)).size === p.elements.length, { message: "identifiants en double" });
export type PropsOrdre = z.infer<typeof schema>;

export const schemaReponse = z.object({ ordre: z.array(z.string().max(8)).max(ELEMENTS_MAX) });
export type ReponseOrdre = z.infer<typeof schemaReponse>;

export const defaut = (): PropsOrdre => ({ consigne: "", elements: [{ id: "1", texte: "" }, { id: "2", texte: "" }, { id: "3", texte: "" }] });

export const verifier = (p: PropsOrdre) => (p.elements.some((e) => !e.texte.trim()) ? "vide" : null);

/** Ordre de départ montré à l'élève : mélangé, jamais déjà juste. */
export function ordreDeDepart<T extends { id: string }>(elements: T[], graine: string): T[] {
  const m = melanger(elements, graine);
  return m.every((e, i) => e.id === elements[i].id) ? [...m.slice(1), m[0]] : m;
}

/** Pour l'élève avant correction : les éléments mélangés (le bon ordre n'est pas envoyé). */
export const masquer = (p: PropsOrdre): PropsOrdre => ({ ...p, elements: ordreDeDepart(p.elements, p.elements.map((e) => e.id).join("")) });
