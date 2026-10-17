import type { Correction } from "../types";
import type { PropsOrdre, ReponseOrdre } from "./schema";

/** Un point par élément à sa place. */
export function grade(props: PropsOrdre, reponse: unknown): Correction {
  const r = reponse as ReponseOrdre;
  return { points: props.elements.filter((e, i) => r.ordre[i] === e.id).length, sur: props.elements.length };
}
