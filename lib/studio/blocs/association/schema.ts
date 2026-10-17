import { z } from "zod";
import { melanger } from "../hasard";

// Association : relier chaque élément de gauche à un élément de droite. La
// colonne de droite peut avoir des intrus (sans élément de gauche).
export const GAUCHES_MAX = 10;
export const DROITES_MAX = 14;
const id = z.string().regex(/^[a-z0-9]{1,8}$/);

export const schema = z
  .object({
    consigne: z.string().max(1000),
    gauches: z.array(z.object({ id, texte: z.string().max(200), cible: z.string().max(8) })).min(2).max(GAUCHES_MAX),
    droites: z.array(z.object({ id, texte: z.string().max(200) })).min(2).max(DROITES_MAX),
  })
  .refine((p) => new Set([...p.gauches.map((g) => `g${g.id}`), ...p.droites.map((d) => `d${d.id}`)]).size === p.gauches.length + p.droites.length, { message: "identifiants en double" });
export type PropsAssociation = z.infer<typeof schema>;

export const schemaReponse = z.object({ liens: z.record(z.string().max(8), z.string().max(8)) });
export type ReponseAssociation = z.infer<typeof schemaReponse>;

export const defaut = (): PropsAssociation => ({
  consigne: "",
  gauches: [{ id: "1", texte: "", cible: "a" }, { id: "2", texte: "", cible: "b" }],
  droites: [{ id: "a", texte: "" }, { id: "b", texte: "" }],
});

export function verifier(p: PropsAssociation): string | null {
  if (p.gauches.some((g) => !g.texte.trim()) || p.droites.some((d) => !d.texte.trim())) return "vide";
  const droites = new Set(p.droites.map((d) => d.id));
  return p.gauches.every((g) => droites.has(g.cible)) ? null : "sansCible";
}

/** Pour l'élève avant correction : pas de cibles, et la colonne de droite dans un ordre qui ne trahit rien. */
export const masquer = (p: PropsAssociation): PropsAssociation => ({
  ...p,
  gauches: p.gauches.map((g) => ({ ...g, cible: "" })),
  droites: melanger(p.droites, p.droites.map((d) => d.id).join("")),
});
