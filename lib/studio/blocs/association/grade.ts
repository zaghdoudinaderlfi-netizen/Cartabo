import type { Correction } from "../types";
import type { PropsAssociation, ReponseAssociation } from "./schema";

/** Un point par élément de gauche relié au bon élément de droite. */
export function grade(props: PropsAssociation, reponse: unknown): Correction {
  const r = reponse as ReponseAssociation;
  return { points: props.gauches.filter((g) => g.cible && r.liens[g.id] === g.cible).length, sur: props.gauches.length };
}
