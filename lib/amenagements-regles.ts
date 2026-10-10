// Aménagements et outils d'aide — règles pures, testées par tests/amenagements-regles.test.ts.
//
// Pour tout le monde, sans rien demander : le réglage de l'affichage (« Aa »),
// la lecture à voix haute et le clavier de caractères spéciaux.
// La calculatrice dépend de la matière (réglage de la direction).
// Le reste est un aménagement, accordé à un élève et validé par un enseignant.

/** Matières où la calculatrice est proposée d'emblée ; la direction ajuste ensuite. */
export const CODES_AVEC_CALCULATRICE: readonly string[] = ["MATHS", "SC_PHYSIQUES", "SCIENCES", "SVT", "TECHNOLOGIE", "ECO_GESTION", "INFORMATIQUE"];
export function calculatriceParDefaut(code: string): boolean {
  return CODES_AVEC_CALCULATRICE.includes(code.trim().toUpperCase());
}

/**
 * Les aménagements qu'un enseignant peut valider pour un élève.
 * - CALCULATRICE : la calculatrice dans toutes les matières (appliqué par le site).
 * - Les autres sont portés à la connaissance des enseignants de la classe, qui
 *   les appliquent en cours et aux devoirs.
 */
export const TYPES_AMENAGEMENT = ["CALCULATRICE", "TEMPS_MAJORE", "ORDINATEUR", "SUJET_AGRANDI", "CONSIGNES_LUES"] as const;
export type TypeAmenagement = (typeof TYPES_AMENAGEMENT)[number];

export function estTypeAmenagement(valeur: unknown): valeur is TypeAmenagement {
  return typeof valeur === "string" && (TYPES_AMENAGEMENT as readonly string[]).includes(valeur);
}

/** Les types cochés dans le formulaire : seuls les types connus, sans doublon. Nul si une valeur est étrangère. */
export function lireTypes(valeurs: unknown[]): TypeAmenagement[] | null {
  if (!valeurs.every(estTypeAmenagement)) return null;
  return [...new Set(valeurs as TypeAmenagement[])];
}

/** Ce qu'il faut ajouter et retirer pour passer des aménagements actuels à ceux voulus. */
export function comparerAmenagements(actuels: readonly string[], voulus: readonly TypeAmenagement[]) {
  return { aAjouter: voulus.filter((t) => !actuels.includes(t)), aRetirer: actuels.filter((t) => !(voulus as readonly string[]).includes(t)) };
}

export type AccesCalculatrice = "toujours" | "selonLaPage";

/**
 * Où un compte voit la calculatrice : partout pour un adulte et pour un élève
 * qui en a l'aménagement ; pour les autres élèves, seulement dans les contenus
 * d'une matière qui l'autorise.
 */
export function accesCalculatrice(role: string, amenagements: readonly string[]): AccesCalculatrice {
  return role !== "ELEVE" || amenagements.includes("CALCULATRICE") ? "toujours" : "selonLaPage";
}
