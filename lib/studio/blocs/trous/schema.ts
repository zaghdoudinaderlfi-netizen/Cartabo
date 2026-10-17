import { z } from "zod";

// Texte à trous : les mots à trouver s'écrivent entre astérisques, plusieurs
// réponses acceptées séparées par « | » :
//   La capitale de la Tunisie est *Tunis|تونس*.
export const TROUS_MAX = 50;
const MOTIF = /\*([^*\n]{1,120})\*/g;

export const schema = z.object({
  texte: z.string().max(4000),
  /** Respecter les majuscules (sinon « tunis » vaut « Tunis »). */
  majuscules: z.boolean(),
  /** Respecter les accents et les voyelles arabes (sinon « eleve » vaut « élève »). */
  accents: z.boolean(),
});
export type PropsTrous = z.infer<typeof schema>;

export const schemaReponse = z.object({ trous: z.array(z.string().max(200)).max(TROUS_MAX) });
export type ReponseTrous = z.infer<typeof schemaReponse>;

export const defaut = (): PropsTrous => ({ texte: "", majuscules: false, accents: false });

export type Segment = { sorte: "texte"; texte: string } | { sorte: "trou"; numero: number; reponses: string[] };

/** Découpe le texte en morceaux de texte et en trous (numérotés à partir de 0). */
export function decouper(texte: string): Segment[] {
  const segments: Segment[] = [];
  let debut = 0;
  let numero = 0;
  for (const m of texte.matchAll(MOTIF)) {
    const reponses = m[1].split("|").map((r) => r.trim()).filter(Boolean);
    if (reponses.length === 0 || numero >= TROUS_MAX) continue;
    if (m.index > debut) segments.push({ sorte: "texte", texte: texte.slice(debut, m.index) });
    segments.push({ sorte: "trou", numero: numero++, reponses });
    debut = m.index + m[0].length;
  }
  if (debut < texte.length) segments.push({ sorte: "texte", texte: texte.slice(debut) });
  return segments;
}

export const nombreDeTrous = (texte: string) => decouper(texte).filter((s) => s.sorte === "trou").length;

export function verifier(p: PropsTrous): string | null {
  return nombreDeTrous(p.texte) === 0 ? "aucunTrou" : null;
}

/** Pour l'élève avant correction : chaque trou garde sa place, sans sa réponse. */
export function masquer(p: PropsTrous): PropsTrous {
  return { ...p, texte: decouper(p.texte).map((s) => (s.sorte === "texte" ? s.texte.replace(/\*/g, "") : "*…*")).join("") };
}
