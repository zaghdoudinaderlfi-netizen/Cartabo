import { z } from "zod";

// Lien vers un site ou un document en ligne : http(s) seulement.
export const schema = z.object({
  url: z.union([z.literal(""), z.string().max(2000).regex(/^https?:\/\/[^\s]+$/)]),
  libelle: z.string().max(160),
  description: z.string().max(300),
  style: z.enum(["bouton", "carte"]),
});
export type PropsLien = z.infer<typeof schema>;

export const defaut = (): PropsLien => ({ url: "", libelle: "", description: "", style: "carte" });

/** Adresse saisie → adresse http(s) valide (https:// ajouté s'il manque), ou null. */
export function lireAdresse(saisie: string): string | null {
  const brut = saisie.trim();
  if (!brut) return null;
  const avecProtocole = /^[a-z][a-z0-9+.-]*:/i.test(brut) ? brut : `https://${brut}`;
  try {
    const url = new URL(avecProtocole);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname.includes(".")) return null;
    const href = url.href;
    return href.length <= 2000 && !/\s/.test(href) ? href : null;
  } catch {
    return null;
  }
}

/** Nom du site affiché sous le lien (sans « www. »). */
export function siteDe(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function verifier(p: PropsLien): string | null {
  return p.url ? null : "adresse";
}
