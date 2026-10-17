import { z } from "zod";
import { schemaChemin } from "../../medias";

// Page HTML interactive (par exemple une page Nadtech) : le fichier est rangé
// dans le stockage privé (2 Mo au plus) et affiché dans un cadre isolé
// (`sandbox` sans `allow-same-origin`) : la page ne peut lire ni Cartabo, ni
// ses cookies, ni la session de l'élève. Si elle envoie un score
// (postMessage), il est enregistré dans la copie.
export const schema = z.object({
  chemin: schemaChemin,
  titre: z.string().max(200),
  /** Hauteur du cadre en pixels (la page peut aussi la demander par postMessage). */
  hauteur: z.number().int().min(200).max(3000),
  /** La page envoie un score à noter. */
  note: z.boolean(),
});
export type PropsHtml = z.infer<typeof schema>;

export const schemaReponse = z.object({ score: z.number().min(0).max(1000), total: z.number().min(1).max(1000) });
export type ReponseHtml = z.infer<typeof schemaReponse>;

export const defaut = (): PropsHtml => ({ chemin: "", titre: "", hauteur: 600, note: false });

export const verifier = (p: PropsHtml) => (p.chemin ? null : "pageManquante");

export const medias = (p: PropsHtml) => (p.chemin ? [p.chemin] : []);

/**
 * Message reçu d'une page : un score ({ type: "cartabo-score", score, total })
 * ou une hauteur ({ type: "cartabo-hauteur", hauteur }). Tout le reste est ignoré.
 */
export function lireMessage(donnees: unknown): { sorte: "score"; score: number; total: number } | { sorte: "hauteur"; hauteur: number } | null {
  if (!donnees || typeof donnees !== "object") return null;
  const d = donnees as Record<string, unknown>;
  const nombre = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  if (d.type === "cartabo-score") {
    const score = nombre(d.score);
    const total = nombre(d.total);
    if (score === null || total === null || total < 1 || total > 1000 || score < 0) return null;
    return { sorte: "score", score: Math.min(score, total), total };
  }
  if (d.type === "cartabo-hauteur") {
    const hauteur = nombre(d.hauteur);
    return hauteur === null ? null : { sorte: "hauteur", hauteur: Math.round(Math.min(5000, Math.max(100, hauteur))) };
  }
  return null;
}
