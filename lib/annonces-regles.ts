import { PRIORITES, type Priorite } from "./notifications-regles";
export { PAGE_ANNONCES } from "./roles";

// Règles des annonces de l'établissement, sans accès à la base.

export const CIBLES = ["TOUS", "ELEVES", "PARENTS", "ENSEIGNANTS"] as const;
export type Cible = (typeof CIBLES)[number];

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_TEXTE = 2000;

export type ErreurAnnonce = "acces" | "formulaire" | "titreVide" | "texteVide" | "tropLong" | "introuvable";

export type AnnonceSaisie = { titre: string; texte: string; cible: Cible; priorite: Priorite; classeId: string | null };

const texte = (valeur: unknown) => (typeof valeur === "string" ? valeur.trim() : "");

/** Lit le formulaire d'une annonce. Une cible ou une priorité inconnue est refusée, jamais devinée. */
export function lireAnnonce(champs: { titre: unknown; texte: unknown; cible: unknown; priorite: unknown; classeId: unknown }): AnnonceSaisie | { erreur: ErreurAnnonce } {
  const titre = texte(champs.titre);
  const corps = texte(champs.texte);
  if (!titre) return { erreur: "titreVide" };
  if (!corps) return { erreur: "texteVide" };
  if (titre.length > LONGUEUR_MAX_TITRE || corps.length > LONGUEUR_MAX_TEXTE) return { erreur: "tropLong" };
  const cible = CIBLES.find((c) => c === champs.cible);
  const priorite = PRIORITES.find((p) => p === champs.priorite);
  if (!cible || !priorite) return { erreur: "formulaire" };
  return { titre, texte: corps, cible, priorite, classeId: texte(champs.classeId) || null };
}

/** Rôles visés par une cible. La direction et la vie scolaire lisent toutes les annonces. */
export function rolesDeLaCible(cible: Cible): ("ELEVE" | "PARENT" | "ENSEIGNANT")[] {
  if (cible === "ELEVES") return ["ELEVE"];
  if (cible === "PARENTS") return ["PARENT"];
  if (cible === "ENSEIGNANTS") return ["ENSEIGNANT"];
  return ["ELEVE", "PARENT", "ENSEIGNANT"];
}
