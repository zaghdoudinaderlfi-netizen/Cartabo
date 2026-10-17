import type { Correction } from "../types";
import type { PropsHtml, ReponseHtml } from "./schema";

/** Le score envoyé par la page, ramené sur 1 point par élément du total (si la page est notée). */
export function grade(props: PropsHtml, reponse: unknown): Correction | null {
  if (!props.note) return null;
  const r = reponse as Partial<ReponseHtml>;
  if (typeof r.score !== "number" || typeof r.total !== "number") return null;
  return { points: Math.min(r.score, r.total), sur: r.total };
}
