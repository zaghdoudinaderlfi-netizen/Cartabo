import { z } from "zod";
import { schemaChemin } from "../../medias";
import { melanger } from "../hasard";

// Image légendée : l'enseignant place des repères numérotés sur une image et
// donne l'étiquette de chacun ; l'élève y glisse les bonnes étiquettes (ou les
// choisit dans une liste). Des intrus peuvent s'ajouter aux étiquettes.
// Position d'un repère : en pourcentage de la largeur et de la hauteur.
export const ZONES_MAX = 15;

export const schema = z.object({
  chemin: schemaChemin,
  alt: z.string().max(300),
  consigne: z.string().max(1000),
  zones: z.array(z.object({ id: z.string().regex(/^[a-z0-9]{1,8}$/), x: z.number().min(0).max(100), y: z.number().min(0).max(100), etiquette: z.string().max(80) })).max(ZONES_MAX),
  /** Étiquettes intruses (ou, pour l'élève avant correction, toutes les étiquettes). */
  intrus: z.array(z.string().max(80)).max(20),
});
export type PropsImageLegendee = z.infer<typeof schema>;

export const schemaReponse = z.object({ etiquettes: z.record(z.string().max(8), z.string().max(80)) });
export type ReponseImageLegendee = z.infer<typeof schemaReponse>;

export const defaut = (): PropsImageLegendee => ({ chemin: "", alt: "", consigne: "", zones: [], intrus: [] });

export function verifier(p: PropsImageLegendee): string | null {
  if (!p.chemin) return "imageManquante";
  if (!p.alt.trim()) return "altManquant";
  if (p.zones.length === 0) return "aucuneZone";
  return p.zones.some((z) => !z.etiquette.trim()) ? "etiquetteVide" : null;
}

/** Les étiquettes proposées à l'élève, sans doublon, dans un ordre stable qui ne suit pas les repères. */
export function banque(p: PropsImageLegendee): string[] {
  const toutes = [...new Set([...p.zones.map((z) => z.etiquette.trim()), ...p.intrus.map((i) => i.trim())].filter(Boolean))];
  return melanger(toutes, toutes.join("|"));
}

/** Pour l'élève avant correction : les repères sans leur étiquette ; toutes les étiquettes passent dans la liste. */
export const masquer = (p: PropsImageLegendee): PropsImageLegendee => ({ ...p, zones: p.zones.map((z) => ({ ...z, etiquette: "" })), intrus: banque(p) });

export const medias = (p: PropsImageLegendee) => (p.chemin ? [p.chemin] : []);
