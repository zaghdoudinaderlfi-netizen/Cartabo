import type { Correction } from "../types";
import { normaliser } from "../trous/grade";
import type { PropsImageLegendee, ReponseImageLegendee } from "./schema";

const egal = (a: string, b: string) => normaliser(a, { majuscules: false, accents: true }) === normaliser(b, { majuscules: false, accents: true });

/** Un point par repère qui a reçu la bonne étiquette. */
export function grade(props: PropsImageLegendee, reponse: unknown): Correction | null {
  if (props.zones.length === 0) return null;
  const r = reponse as ReponseImageLegendee;
  return { points: props.zones.filter((z) => z.etiquette && r.etiquettes[z.id] && egal(r.etiquettes[z.id], z.etiquette)).length, sur: props.zones.length };
}
