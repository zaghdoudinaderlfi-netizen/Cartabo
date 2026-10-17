import { z } from "zod";

// Dépôt de fichier par l'élève : formats permis, taille maximale, nombre de
// fichiers, photo prise avec la caméra (téléphone, tablette). L'envoi réel
// (stockage, copie de l'élève) arrive avec le lecteur élève (phase 4).
export const FORMATS = {
  image: [".jpg", ".jpeg", ".png", ".webp", ".heic"],
  pdf: [".pdf"],
  document: [".docx", ".odt", ".pptx", ".odp", ".xlsx", ".ods", ".txt"],
  audio: [".mp3", ".m4a", ".ogg", ".wav", ".webm"],
  video: [".mp4", ".webm", ".mov"],
} as const;
export type FormatDepot = keyof typeof FORMATS;
export const NOMS_FORMATS = Object.keys(FORMATS) as FormatDepot[];

/** Type MIME d'un fichier déposé, d'après son extension (sans le point). */
export const TYPES_MIME: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic",
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", odt: "application/vnd.oasis.opendocument.text",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation", odp: "application/vnd.oasis.opendocument.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ods: "application/vnd.oasis.opendocument.spreadsheet", txt: "text/plain",
  mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav", webm: "video/webm", mp4: "video/mp4", mov: "video/quicktime",
};

/** Limite du stockage (offre gratuite de Supabase : 50 Mo par fichier). */
export const TAILLE_MAX_MO = 50;
export const TAILLE_DEFAUT_MO = 20;

export const schema = z.object({
  consigne: z.string().max(2000),
  formats: z.array(z.enum(NOMS_FORMATS as [FormatDepot, ...FormatDepot[]])).min(1).max(NOMS_FORMATS.length),
  tailleMaxMo: z.number().int().min(1).max(TAILLE_MAX_MO),
  fichiersMax: z.number().int().min(1).max(10),
  /** Bouton « Prendre une photo » sur téléphone et tablette. */
  camera: z.boolean(),
  bareme: z.number().int().min(0).max(100),
});
export type PropsDepot = z.infer<typeof schema>;

const fichier = z.object({ id: z.string().max(64), nom: z.string().max(200), taille: z.number().int().min(0) });
export const schemaReponse = z.object({ fichiers: z.array(fichier).max(10) });
export type ReponseDepot = z.infer<typeof schemaReponse>;

export const defaut = (): PropsDepot => ({ consigne: "", formats: ["image", "pdf"], tailleMaxMo: TAILLE_DEFAUT_MO, fichiersMax: 1, camera: true, bareme: 1 });

/** Accept du champ de fichier : les extensions des formats permis. */
export const acceptDe = (p: Pick<PropsDepot, "formats">) => p.formats.flatMap((f) => FORMATS[f]).join(",");

/** Le fichier choisi est-il permis ? */
export function fichierPermis(p: Pick<PropsDepot, "formats" | "tailleMaxMo">, nom: string, taille: number): "format" | "taille" | null {
  const i = nom.lastIndexOf(".");
  const extension = i < 0 ? "" : nom.slice(i).toLowerCase();
  if (!p.formats.some((f) => (FORMATS[f] as readonly string[]).includes(extension))) return "format";
  return taille > p.tailleMaxMo * 1024 * 1024 ? "taille" : null;
}

export function verifier(p: PropsDepot): string | null {
  return p.consigne.trim() ? null : "consigne";
}
