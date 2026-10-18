import type { Correction } from "../types";
import { normaliser } from "../trous/grade";
import { ZONES_CORRIGEES, lireNombre, type PropsDocument, type ReponseDocument, type ZoneDocument } from "./schema";

/** Une zone à réponse attendue est-elle juste ? */
export function zoneJuste(props: PropsDocument, zone: ZoneDocument, valeur: string | boolean | string[] | undefined): boolean {
  if (zone.type === "case") return (valeur === true) === (zone.attendu.trim().toLowerCase() === "oui");
  if (zone.type === "choix") {
    // Tous les choix justes cochés, et aucun autre.
    const justes = new Set(choixJustes(zone));
    const coches = new Set(Array.isArray(valeur) ? valeur : []);
    return justes.size > 0 && justes.size === coches.size && [...justes].every((c) => coches.has(c));
  }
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

/** Choix multiple : les choix justes (parmi ceux proposés). */
export const choixJustes = (zone: ZoneDocument) => zone.attendu.split("|").filter((c) => c.trim() && zone.options.includes(c));

/** La zone est-elle corrigée automatiquement ? */
export const zoneCorrigee = (zone: ZoneDocument) => ZONES_CORRIGEES.includes(zone.type) && (zone.type === "choix" ? choixJustes(zone).length > 0 : zone.attendu.trim() !== "");

/** Un point par zone juste, parmi les zones qui ont une réponse attendue. */
export function grade(props: PropsDocument, reponse: unknown): Correction | null {
  const r = reponse as ReponseDocument;
  const corrigees = props.zones.filter(zoneCorrigee);
  if (corrigees.length === 0) return null;
  return { points: corrigees.filter((z) => zoneJuste(props, z, r.champs[z.id])).length, sur: corrigees.length };
}
