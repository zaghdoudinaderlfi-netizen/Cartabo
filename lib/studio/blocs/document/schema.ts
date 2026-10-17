import { z } from "zod";
import { schemaChemin } from "../../medias";

// Document à compléter : un PDF ou des photos, rendus en images de page dans
// le navigateur, sur lesquelles l'enseignant pose des zones (un mot à
// compléter, un texte à écrire, une case à cocher). Repère des zones : une
// page fait 1000 unités de large, quelle que soit la taille de l'écran (même
// repère que les documents interactifs, components/fiches/feuille.tsx).
export const PAGES_MAX = 20;
export const ZONES_MAX = 150;
export const TYPES_ZONE = ["champ", "nombre", "texte", "case", "liste"] as const;
export type TypeZone = (typeof TYPES_ZONE)[number];

const page = z.object({ chemin: schemaChemin.refine((c) => c !== ""), largeur: z.number().int().min(1).max(10000), hauteur: z.number().int().min(1).max(30000) });
const zone = z.object({
  id: z.string().regex(/^[a-z0-9]{2,16}$/),
  page: z.number().int().min(0).max(PAGES_MAX - 1),
  type: z.enum(TYPES_ZONE),
  x: z.number().min(0).max(1000),
  y: z.number().min(0).max(60000),
  l: z.number().min(10).max(1000),
  h: z.number().min(10).max(2000),
  /** Réponse attendue : texte (plusieurs séparées par « | ») ; nombre ; case : « oui » ou « non » ; liste : le choix juste. Vide : corrigé par l'enseignant. */
  attendu: z.string().max(200),
  /** Liste : les choix proposés. */
  options: z.array(z.string().max(80)).max(12).default([]),
  /** Nombre : écart accepté autour de la réponse attendue. */
  tolerance: z.number().min(0).max(1_000_000).default(0),
});
export type ZoneDocument = z.infer<typeof zone>;

export const schema = z
  .object({
    consigne: z.string().max(1000),
    pages: z.array(page).max(PAGES_MAX),
    zones: z.array(zone).max(ZONES_MAX),
    majuscules: z.boolean(),
    accents: z.boolean(),
    /** Points des zones sans réponse attendue (corrigées par l'enseignant). */
    bareme: z.number().int().min(0).max(100),
    /** L'élève peut écrire et dessiner au crayon sur le document. */
    dessin: z.boolean().default(false),
  })
  .refine((p) => p.zones.every((z) => z.page < p.pages.length), { message: "zone hors du document" })
  .refine((p) => new Set(p.zones.map((z) => z.id)).size === p.zones.length, { message: "zones en double" });
export type PropsDocument = z.infer<typeof schema>;

const trait = z.object({ p: z.number().int().min(0).max(PAGES_MAX - 1), c: z.enum(["rouge", "orange", "jaune", "vert", "bleu", "violet", "rose", "noir"]), pts: z.array(z.number().min(-100).max(60000)).max(4000) });
export const schemaReponse = z.object({
  champs: z.record(z.string().max(16), z.union([z.string().max(2000), z.boolean()])),
  /** Traits au crayon de l'élève. */
  traits: z.array(trait).max(300).optional(),
});
export type ReponseDocument = z.infer<typeof schemaReponse>;

export const defaut = (): PropsDocument => ({ consigne: "", pages: [], zones: [], majuscules: false, accents: false, bareme: 0, dessin: false });

/** Nombre saisi (virgule ou point, espaces ignorés), ou null. */
export function lireNombre(saisie: string): number | null {
  const t = saisie.replace(/\s/g, "").replace(",", ".");
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function verifier(p: PropsDocument): string | null {
  if (p.pages.length === 0) return "documentManquant";
  if (p.zones.length === 0) return "aucuneZone";
  return null;
}

/** Pour l'élève avant correction : les zones sans leur réponse attendue. */
export const masquer = (p: PropsDocument): PropsDocument => ({ ...p, zones: p.zones.map((z) => ({ ...z, attendu: "" })) });

export const medias = (p: PropsDocument) => p.pages.map((pg) => pg.chemin);
