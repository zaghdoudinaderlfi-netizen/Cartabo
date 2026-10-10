// Règles pures des cours par matière (sans base de données), testées par
// tests/cours-regles.test.ts.
import { normaliserLienVisio } from "./tableau-de-bord-regles";

export type ErreurCours =
  | "acces"
  | "formulaire"
  | "formule"
  | "introuvable"
  | "titreObligatoire"
  | "titreTropLong"
  | "contenuTropLong"
  | "lienInvalide"
  | "lienTropLong"
  | "classeInconnue"
  | "trop";

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_CONTENU = 20_000;
/** Chapitres qu'un enseignant peut ouvrir dans une matière. */
export const CHAPITRES_MAX = 40;
/** Leçons d'un chapitre. */
export const LECONS_MAX = 40;

export type LeconSaisie = { titre: string; contenu: string; lien: string | null; video: string | null; publiee: boolean };

function lireTitre(valeur: unknown): { titre: string } | { erreur: ErreurCours } {
  if (typeof valeur !== "string") return { erreur: "formulaire" };
  const titre = valeur.replace(/\s+/g, " ").trim();
  if (!titre) return { erreur: "titreObligatoire" };
  if (titre.length > LONGUEUR_MAX_TITRE) return { erreur: "titreTropLong" };
  return { titre };
}

/** Titre d'un chapitre. */
export const lireChapitre = lireTitre;

/** Adresse https facultative (même règle que la classe à distance). */
function lireAdresse(valeur: unknown): { lien: string | null } | { erreur: ErreurCours } {
  const lecture = normaliserLienVisio(valeur);
  if ("erreur" in lecture) return { erreur: lecture.erreur === "lienTropLong" ? "lienTropLong" : lecture.erreur === "lienInvalide" ? "lienInvalide" : "formulaire" };
  return lecture;
}

/** Une leçon : un titre, un texte dont les retours à la ligne sont gardés, et au besoin un lien et une vidéo. */
export function lireLecon(champs: { titre: unknown; contenu: unknown; lien: unknown; video: unknown; publiee: unknown }): { lecon: LeconSaisie } | { erreur: ErreurCours } {
  const titre = lireTitre(champs.titre);
  if ("erreur" in titre) return titre;
  if (champs.contenu !== null && champs.contenu !== undefined && typeof champs.contenu !== "string") return { erreur: "formulaire" };
  const contenu = (champs.contenu ?? "").replace(/\r\n?/g, "\n").trim();
  if (contenu.length > LONGUEUR_MAX_CONTENU) return { erreur: "contenuTropLong" };
  const lien = lireAdresse(champs.lien);
  if ("erreur" in lien) return lien;
  const video = lireAdresse(champs.video);
  if ("erreur" in video) return video;
  return { lecon: { titre: titre.titre, contenu, lien: lien.lien, video: video.lien, publiee: champs.publiee === "on" || champs.publiee === true } };
}

const HOTES_YOUTUBE = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com"]);

/**
 * Adresse du lecteur intégré pour une vidéo YouTube (sans cookie de suivi).
 * Null pour toute autre adresse : la vidéo s'ouvre alors par un simple lien.
 */
export function lecteurVideo(adresse: string | null): string | null {
  if (!adresse) return null;
  let url: URL;
  try {
    url = new URL(adresse);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !HOTES_YOUTUBE.has(url.hostname)) return null;
  const morceaux = url.pathname.split("/").filter(Boolean);
  const id = url.hostname === "youtu.be" ? morceaux[0] : morceaux[0] === "watch" ? url.searchParams.get("v") : ["embed", "shorts", "live"].includes(morceaux[0]) ? morceaux[1] : null;
  return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}

/**
 * Déplace un élément d'un cran dans une liste ordonnée : rend les deux
 * éléments à échanger, ou null s'il est déjà au bout (ou absent).
 */
export function voisinAEchanger<T extends { id: string }>(liste: T[], id: string, sens: "monter" | "descendre"): [T, T] | null {
  const rang = liste.findIndex((e) => e.id === id);
  const autre = sens === "monter" ? rang - 1 : rang + 1;
  if (rang === -1 || autre < 0 || autre >= liste.length) return null;
  return [liste[rang], liste[autre]];
}
