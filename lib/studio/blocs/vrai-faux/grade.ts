import type { Correction } from "../types";
import type { PropsVraiFaux, ReponseVraiFaux } from "./schema";

/** 1 point si l'élève a choisi la bonne réponse. */
export function grade(props: PropsVraiFaux, reponse: unknown): Correction {
  const r = reponse as ReponseVraiFaux;
  return { points: r.valeur === props.vrai ? 1 : 0, sur: 1 };
}
