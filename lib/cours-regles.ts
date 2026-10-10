// Règles pures des cours par matière (sans base de données), testées par
// tests/cours-regles.test.ts.
import { normaliserLienVisio } from "./tableau-de-bord-regles";
import { TAILLE_MAX_OCTETS, extensionDe } from "./fichiers";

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
  | "trop"
  | "fichierNom"
  | "fichierFormat"
  | "fichierTaille"
  | "fichierTrop"
  | "stockage";

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_CONTENU = 20_000;
/** Chapitres qu'un enseignant peut ouvrir dans une matière. */
export const CHAPITRES_MAX = 40;
/** Leçons d'un chapitre. */
export const LECONS_MAX = 40;

export type LeconSaisie = { titre: string; contenu: string; lien: string | null; /** Le lien s'affiche dans la page de la leçon (cadre intégré). */ lienIntegre?: boolean; video: string | null; publiee: boolean };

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
export function lireLecon(champs: { titre: unknown; contenu: unknown; lien: unknown; lienIntegre?: unknown; video: unknown; publiee: unknown }): { lecon: LeconSaisie } | { erreur: ErreurCours } {
  const titre = lireTitre(champs.titre);
  if ("erreur" in titre) return titre;
  if (champs.contenu !== null && champs.contenu !== undefined && typeof champs.contenu !== "string") return { erreur: "formulaire" };
  const contenu = (champs.contenu ?? "").replace(/\r\n?/g, "\n").trim();
  if (contenu.length > LONGUEUR_MAX_CONTENU) return { erreur: "contenuTropLong" };
  const lien = lireAdresse(champs.lien);
  if ("erreur" in lien) return lien;
  const video = lireAdresse(champs.video);
  if ("erreur" in video) return video;
  return { lecon: { titre: titre.titre, contenu, lien: lien.lien, lienIntegre: !!lien.lien && (champs.lienIntegre === "on" || champs.lienIntegre === true), video: video.lien, publiee: champs.publiee === "on" || champs.publiee === true } };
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

/** Fichiers qu'une leçon peut porter. */
export const FICHIERS_MAX = 10;
export const LONGUEUR_MAX_NOM_FICHIER = 120;
export const TAILLE_MAX_FICHIER = TAILLE_MAX_OCTETS;

// Documents de cours et images. Pas de HTML ni de SVG : ils peuvent contenir du script.
export const TYPES_DE_FICHIER: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
/** Pour le champ de choix du fichier. */
export const EXTENSIONS_ACCEPTEES = Object.keys(TYPES_DE_FICHIER).map((e) => `.${e}`).join(",");

export type FichierSaisi = { nom: string; extension: string; type: string; taille: number };

/** Le fichier qu'un enseignant veut joindre : son nom tel qu'il sera affiché, son format (d'après l'extension) et sa taille annoncée. */
export function lireFichier(champs: { nom: unknown; taille: unknown }): { fichier: FichierSaisi } | { erreur: ErreurCours } {
  if (typeof champs.nom !== "string" || typeof champs.taille !== "number" || !Number.isInteger(champs.taille)) return { erreur: "formulaire" };
  // Le nom seul, sans dossier ni caractère de contrôle.
  const nom = (champs.nom.split(/[/\\]/).pop() ?? "").replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  if (!nom || nom.length > LONGUEUR_MAX_NOM_FICHIER) return { erreur: "fichierNom" };
  const extension = extensionDe(nom);
  const type = TYPES_DE_FICHIER[extension];
  if (!type) return { erreur: "fichierFormat" };
  if (champs.taille <= 0 || champs.taille > TAILLE_MAX_FICHIER) return { erreur: "fichierTaille" };
  return { fichier: { nom, extension, type, taille: champs.taille } };
}

/** Dossier d'une leçon dans le stockage : un fichier ne s'y range que là. */
export const dossierDeLaLecon = (etablissementId: string, leconId: string) => `${etablissementId}/${leconId}/`;

/** Vrai si ce chemin est bien un fichier du dossier de la leçon (un identifiant et une extension connue, rien d'autre). */
export function cheminDeLaLecon(chemin: unknown, etablissementId: string, leconId: string): chemin is string {
  if (typeof chemin !== "string") return false;
  const dossier = dossierDeLaLecon(etablissementId, leconId);
  if (!chemin.startsWith(dossier)) return false;
  const [identifiant, extension, ...reste] = chemin.slice(dossier.length).split(".");
  return reste.length === 0 && /^[0-9a-f-]{36}$/.test(identifiant) && extension in TYPES_DE_FICHIER;
}

/**
 * Ajoute à une adresse signée du stockage le nom sous lequel le fichier doit
 * s'enregistrer. Fait ici plutôt que par l'option « download » de la
 * bibliothèque du stockage, qui encode le nom deux fois : une apostrophe ou une
 * lettre accentuée arrivait en « %27 », « %C3%A9 » dans le nom du fichier.
 */
export function avecNomDeTelechargement(adresseSignee: string, nom: string): string {
  const adresse = new URL(adresseSignee);
  adresse.searchParams.set("download", nom);
  return adresse.toString();
}
