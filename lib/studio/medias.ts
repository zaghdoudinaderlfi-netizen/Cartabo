// Fichiers des cours du studio (images, vidéos envoyées par l'enseignant).
// Module pur, testé dans tests/studio-medias.test.ts.
//
// Le fichier ne passe jamais par l'application : l'enseignant reçoit une
// adresse d'envoi signée, valable pour un seul chemin, et dépose le fichier
// directement dans le stockage (bucket privé). Le bloc ne garde que le chemin ;
// l'affichage demande une adresse de lecture signée, de courte durée.
//
// Chemin : studio/<établissement>/<cours>/<identifiant>.<extension>. Une copie
// de cours (même établissement) garde les chemins de l'original : la lecture
// est donc permise pour tout chemin de l'établissement, jamais d'un autre.
import { z } from "zod";

export const SORTES_MEDIA = {
  image: { extensions: { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" } as Record<string, string>, tailleMax: 10 * 1024 * 1024 },
  video: { extensions: { mp4: "video/mp4", webm: "video/webm" } as Record<string, string>, tailleMax: 50 * 1024 * 1024 },
  /** Page HTML interactive : affichée dans un cadre isolé (bloc « HTML interactif »). */
  html: { extensions: { html: "text/html", htm: "text/html" } as Record<string, string>, tailleMax: 2 * 1024 * 1024 },
} as const;
export type SorteMedia = keyof typeof SORTES_MEDIA;

const EXTENSIONS = [...new Set(Object.values(SORTES_MEDIA).flatMap((s) => Object.keys(s.extensions)))].join("|");
const MOTIF_CHEMIN = new RegExp(`^studio/[\\w-]{1,64}/[\\w-]{1,64}/[\\w-]{1,64}\\.(${EXTENSIONS})$`);

/** Chemin d'un fichier du studio, ou vide (bloc sans fichier). */
export const schemaChemin = z.union([z.literal(""), z.string().max(240).regex(MOTIF_CHEMIN)]);

export const schemaEnvoiMedia = z.object({
  coursId: z.string().min(1).max(64),
  sorte: z.enum(["image", "video", "html"]),
  nom: z.string().min(1).max(200),
  taille: z.number().int().min(1),
});

export function extensionDuNom(nom: string): string {
  const i = nom.lastIndexOf(".");
  return i < 0 ? "" : nom.slice(i + 1).toLowerCase();
}

/** Le fichier annoncé est-il permis pour cette sorte ? Rend son type, ou la raison du refus. */
export function lireMedia(sorte: SorteMedia, nom: string, taille: number): { ok: true; extension: string; type: string } | { ok: false; erreur: "mediaFormat" | "mediaTaille" } {
  const regle = SORTES_MEDIA[sorte];
  const extension = extensionDuNom(nom);
  const type = regle.extensions[extension];
  if (!type) return { ok: false, erreur: "mediaFormat" };
  if (taille > regle.tailleMax) return { ok: false, erreur: "mediaTaille" };
  return { ok: true, extension, type };
}

export function dossierDuCours(etablissementId: string, coursId: string): string {
  return `studio/${etablissementId}/${coursId}/`;
}

/** Un chemin du studio de cet établissement (lecture permise). */
export function cheminDeLEtablissement(chemin: unknown, etablissementId: string): chemin is string {
  return typeof chemin === "string" && MOTIF_CHEMIN.test(chemin) && chemin.startsWith(`studio/${etablissementId}/`);
}

/** Un chemin du dossier de ce cours (confirmation d'un envoi). */
export function cheminDuCours(chemin: unknown, etablissementId: string, coursId: string): chemin is string {
  return typeof chemin === "string" && MOTIF_CHEMIN.test(chemin) && chemin.startsWith(dossierDuCours(etablissementId, coursId));
}

/** Accept du champ de choix de fichier, pour une sorte. */
export function acceptDe(sorte: SorteMedia): string {
  return Object.keys(SORTES_MEDIA[sorte].extensions).map((e) => `.${e}`).join(",");
}
