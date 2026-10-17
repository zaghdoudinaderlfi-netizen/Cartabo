import type { Correction } from "../types";
import { normaliser } from "../trous/grade";
import { lireNombre, type PropsDocument, type ReponseDocument, type ZoneDocument } from "./schema";

/** Une zone à réponse attendue est-elle juste ? */
export function zoneJuste(props: PropsDocument, zone: ZoneDocument, valeur: string | boolean | undefined): boolean {
  if (zone.type === "case") return (valeur === true) === (zone.attendu.trim().toLowerCase() === "oui");
  if (typeof valeur !== "string" || !valeur.trim()) return false;
  if (zone.type === "nombre") {
    const attendu = lireNombre(zone.attendu);
    const donne = lireNombre(valeur);
    return attendu !== null && donne !== null && Math.abs(donne - attendu) <= zone.tolerance + 1e-9;
  }
  if (zone.type === "liste") return valeur === zone.attendu;
  const attendus = new Set(zone.attendu.split("|").map((a) => normaliser(a, props)).filter(Boolean));
  return attendus.has(normaliser(valeur, props));
}

/** Un point par zone juste, parmi les zones qui ont une réponse attendue. */
export function grade(props: PropsDocument, reponse: unknown): Correction | null {
  const r = reponse as ReponseDocument;
  const corrigees = props.zones.filter((z) => z.attendu.trim() !== "");
  if (corrigees.length === 0) return null;
  return { points: corrigees.filter((z) => zoneJuste(props, z, r.champs[z.id])).length, sur: corrigees.length };
}
