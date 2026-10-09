// Règles du cahier de textes. Module pur, sans base de données : testé dans
// tests/cahier-regles.test.ts et appelé par lib/cahier.ts.

// Codes d'erreur traduits par les Server Actions (messages « cahier.erreurs »).
export type ErreurCahier =
  | "acces"
  | "formulaire"
  | "introuvable"
  | "dateInvalide"
  | "dateHorsAnnee"
  | "contenuObligatoire"
  | "texteTropLong"
  | "travailSansDate"
  | "echeanceAvantSeance"
  | "echeanceHorsAnnee";

export const LONGUEUR_MAX_TEXTE = 2000;

export type Travail = { description: string; pourLe: Date };

/** Texte saisi sur plusieurs lignes : fins de ligne unifiées, lignes vides en trop retirées. */
export function nettoyerTexte(valeur: unknown): { texte: string } | { erreur: ErreurCahier } {
  const texte =
    typeof valeur === "string"
      ? valeur
          .replace(/\r\n?/g, "\n")
          .split("\n")
          .map((ligne) => ligne.trimEnd())
          .join("\n")
          .replace(/\n{3,}/g, "\n\n")
          .trim()
      : "";
  if (texte.length > LONGUEUR_MAX_TEXTE) return { erreur: "texteTropLong" };
  return { texte };
}

type Annee = { dateDebut: Date; dateFin: Date };

/**
 * Une séance se note à une date de l'année scolaire de la classe (passée ou à
 * venir : un enseignant peut préparer son cahier). Le travail, s'il y en a un,
 * est pour le jour de la séance ou plus tard, dans la même année.
 */
export function validerSeance(
  { date, contenu, travail }: { date: Date; contenu: string; travail: Travail | null },
  annee: Annee
): ErreurCahier | null {
  if (!contenu) return "contenuObligatoire";
  if (date < annee.dateDebut || date > annee.dateFin) return "dateHorsAnnee";
  if (travail) {
    if (travail.pourLe < date) return "echeanceAvantSeance";
    if (travail.pourLe > annee.dateFin) return "echeanceHorsAnnee";
  }
  return null;
}

/**
 * Travail lu dans le formulaire : aucun si la description est vide ; une
 * description sans date est une erreur.
 */
export function lireTravail(description: string, pourLe: Date | null): { travail: Travail | null } | { erreur: ErreurCahier } {
  if (!description) return { travail: null };
  if (!pourLe) return { erreur: "travailSansDate" };
  return { travail: { description, pourLe } };
}
