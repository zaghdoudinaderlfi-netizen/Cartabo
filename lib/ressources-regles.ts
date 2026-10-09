// Règles pures des ressources par matière (sans base de données), testées par
// tests/ressources-regles.test.ts.
import { normaliserLienVisio } from "./tableau-de-bord-regles";

export type ErreurRessource =
  | "acces"
  | "formulaire"
  | "formule"
  | "introuvable"
  | "titreObligatoire"
  | "titreTropLong"
  | "descriptionTropLongue"
  | "lienObligatoire"
  | "lienInvalide"
  | "lienTropLong"
  | "classeInconnue"
  | "trop";

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_DESCRIPTION = 500;
/** Ressources qu'un enseignant peut proposer pour une matière. */
export const RESSOURCES_MAX = 60;

export type RessourceSaisie = { titre: string; description: string | null; lien: string };

const texte = (valeur: unknown) => (typeof valeur === "string" ? valeur.replace(/\s+/g, " ").trim() : null);

/** Titre, description facultative et adresse https d'une ressource. */
export function lireRessource(champs: { titre: unknown; description: unknown; lien: unknown }): { ressource: RessourceSaisie } | { erreur: ErreurRessource } {
  const titre = texte(champs.titre);
  const description = champs.description === null || champs.description === undefined ? "" : texte(champs.description);
  if (titre === null || description === null) return { erreur: "formulaire" };
  if (!titre) return { erreur: "titreObligatoire" };
  if (titre.length > LONGUEUR_MAX_TITRE) return { erreur: "titreTropLong" };
  if (description.length > LONGUEUR_MAX_DESCRIPTION) return { erreur: "descriptionTropLongue" };

  // Même règle que la classe à distance : https, adresse complète, sans identifiant.
  const lien = normaliserLienVisio(champs.lien);
  if ("erreur" in lien) return { erreur: lien.erreur === "lienTropLong" ? "lienTropLong" : lien.erreur === "lienInvalide" ? "lienInvalide" : "formulaire" };
  if (!lien.lien) return { erreur: "lienObligatoire" };
  return { ressource: { titre, description: description || null, lien: lien.lien } };
}

/**
 * Classes visées : celles qui sont cochées, à condition qu'elles soient toutes
 * parmi les classes où l'enseignant porte la matière. Rien de coché : toutes.
 */
export function choisirClasses(cochees: string[], possibles: string[]): { classeIds: string[] } | { erreur: ErreurRessource } {
  const uniques = [...new Set(cochees)];
  if (uniques.some((id) => !possibles.includes(id))) return { erreur: "classeInconnue" };
  return { classeIds: uniques.length > 0 ? uniques : possibles };
}
