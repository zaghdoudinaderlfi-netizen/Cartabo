import type { Correction } from "../types";
import type { PropsQcm, ReponseQcm } from "./schema";

/**
 * Tout ou rien : 1 point si l'élève a coché exactement les bonnes réponses
 * (une seule, ou toutes s'il y en a plusieurs), 0 sinon.
 */
export function grade(props: PropsQcm, reponse: unknown): Correction | null {
  const r = reponse as ReponseQcm;
  const bonnes = new Set(props.choix.filter((c) => c.correct).map((c) => c.id));
  if (bonnes.size === 0) return null;
  const connus = new Set(props.choix.map((c) => c.id));
  const choisis = new Set(r.choisis.filter((id) => connus.has(id)));
  const juste = choisis.size === bonnes.size && [...choisis].every((id) => bonnes.has(id));
  return { points: juste ? 1 : 0, sur: 1 };
}
