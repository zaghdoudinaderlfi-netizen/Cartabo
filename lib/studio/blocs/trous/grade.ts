import type { Correction } from "../types";
import { decouper, type PropsTrous, type ReponseTrous } from "./schema";

/**
 * Forme comparable d'une réponse : espaces resserrés, apostrophes unifiées,
 * tatweel arabe retiré ; selon les tolérances, sans majuscules, et sans accents
 * ni voyelles arabes (les formes de l'alif et le ى final sont alors confondus).
 */
export function normaliser(texte: string, { majuscules, accents }: { majuscules: boolean; accents: boolean }): string {
  let r = texte.normalize("NFC").replace(/ـ/g, "").replace(/[’‘`´]/g, "'").replace(/\s+/g, " ").trim();
  if (!majuscules) r = r.toLocaleLowerCase("fr");
  if (!accents) r = r.normalize("NFD").replace(/\p{M}/gu, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").normalize("NFC");
  return r;
}

/** Un trou juste ? */
export function trouJuste(props: PropsTrous, reponses: string[], saisie: string | undefined): boolean {
  if (!saisie?.trim()) return false;
  const attendu = new Set(reponses.map((r) => normaliser(r, props)));
  return attendu.has(normaliser(saisie, props));
}

/** Un point par trou juste. */
export function grade(props: PropsTrous, reponse: unknown): Correction | null {
  const r = reponse as ReponseTrous;
  const trous = decouper(props.texte).filter((s) => s.sorte === "trou");
  if (trous.length === 0) return null;
  const points = trous.filter((t) => t.sorte === "trou" && trouJuste(props, t.reponses, r.trous[t.numero])).length;
  return { points, sur: trous.length };
}
