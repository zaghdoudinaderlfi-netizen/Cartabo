// Règles pures du casier (sans base de données), testées par tests/casier-regles.test.ts.
import { TYPES_DE_FICHIER } from "./cours-regles";
import { parserDate } from "./structure-regles";

export type ErreurCasier =
  | "acces"
  | "formulaire"
  | "formule"
  | "introuvable"
  | "titreObligatoire"
  | "titreTropLong"
  | "consigneTropLongue"
  | "dateInvalide"
  | "classeInconnue"
  | "trop"
  | "ferme"
  | "messageTropLong"
  | "fichierNom"
  | "fichierFormat"
  | "fichierTaille"
  | "fichierTrop"
  | "stockage";

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_CONSIGNE = 1000;
export const LONGUEUR_MAX_MESSAGE = 1000;
/** Casiers qu'un enseignant peut ouvrir dans une matière. */
export const CASIERS_MAX = 60;
/** Fichiers qu'un élève peut déposer dans un casier. */
export const FICHIERS_MAX_DEPOT = 5;

export type CasierSaisi = { titre: string; consigne: string; pourLe: Date | null };

const texte = (valeur: unknown) => (typeof valeur === "string" ? valeur.replace(/\r\n?/g, "\n").trim() : valeur === null || valeur === undefined ? "" : null);

/** Titre, consigne et date limite (facultative) d'un casier. */
export function lireCasier(champs: { titre: unknown; consigne: unknown; pourLe: unknown }): { casier: CasierSaisi } | { erreur: ErreurCasier } {
  if (typeof champs.titre !== "string") return { erreur: "formulaire" };
  const titre = champs.titre.replace(/\s+/g, " ").trim();
  if (!titre) return { erreur: "titreObligatoire" };
  if (titre.length > LONGUEUR_MAX_TITRE) return { erreur: "titreTropLong" };
  const consigne = texte(champs.consigne);
  if (consigne === null) return { erreur: "formulaire" };
  if (consigne.length > LONGUEUR_MAX_CONSIGNE) return { erreur: "consigneTropLongue" };
  const brute = typeof champs.pourLe === "string" ? champs.pourLe.trim() : "";
  const pourLe = brute ? parserDate(brute) : null;
  if (brute && !pourLe) return { erreur: "dateInvalide" };
  return { casier: { titre, consigne, pourLe } };
}

/** Message de l'élève, ou mot de l'enseignant. */
export function lireMessage(valeur: unknown): { message: string } | { erreur: ErreurCasier } {
  const message = texte(valeur);
  if (message === null) return { erreur: "formulaire" };
  return message.length > LONGUEUR_MAX_MESSAGE ? { erreur: "messageTropLong" } : { message };
}

/**
 * Vrai si le dépôt est arrivé après la date limite : après la fin de ce jour-là
 * à Tunis (UTC+1, sans heure d'été). Sans date limite ou sans dépôt : jamais.
 */
export function enRetard(deposeLe: Date | null, pourLe: Date | null): boolean {
  if (!deposeLe || !pourLe) return false;
  const finDuJourATunis = pourLe.getTime() + 23 * 3600 * 1000;
  return deposeLe.getTime() >= finDuJourATunis;
}

/** Dossier des fichiers d'un élève dans un casier. */
export const dossierDuDepot = (etablissementId: string, casierId: string, eleveId: string) => `${etablissementId}/casier/${casierId}/${eleveId}/`;

/** Vrai si ce chemin est bien un fichier du dossier de cet élève dans ce casier (un identifiant et une extension connue, rien d'autre). */
export function cheminDuDepot(chemin: unknown, etablissementId: string, casierId: string, eleveId: string): chemin is string {
  if (typeof chemin !== "string") return false;
  const dossier = dossierDuDepot(etablissementId, casierId, eleveId);
  if (!chemin.startsWith(dossier)) return false;
  const [identifiant, extension, ...reste] = chemin.slice(dossier.length).split(".");
  return reste.length === 0 && /^[0-9a-f-]{36}$/.test(identifiant) && extension in TYPES_DE_FICHIER;
}
