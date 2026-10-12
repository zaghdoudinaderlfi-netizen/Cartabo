// Adresse de la page de connexion d'un établissement : /ecole/<adresse>.
// Des lettres sans accent, des chiffres et des tirets, pour qu'elle se dicte et se recopie sans erreur.

export const PAGE_ECOLE = "/ecole";
export const LONGUEUR_ADRESSE = { min: 3, max: 40 } as const;
/** Mots qui prêteraient à confusion avec une page de Cartabo. */
const RESERVEES = new Set(["cartabo", "admin", "plateforme", "connexion", "demo", "api", "ecole", "support", "direction", "enseignant", "eleve", "parent", "vie-scolaire"]);

export type ErreurAdresse = "adresseInvalide" | "adresseReservee";

/** Adresse proposée à partir d'une saisie libre : minuscules, sans accent, tirets à la place du reste. */
export function normaliserAdresse(valeur: string): string {
  return valeur
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Lit l'adresse saisie. Vide : l'établissement n'a pas de page à lui (null). */
export function lireAdresse(valeur: unknown): { ok: true; adresse: string | null } | { ok: false; erreur: ErreurAdresse } {
  if (typeof valeur !== "string" || !valeur.trim()) return { ok: true, adresse: null };
  const adresse = normaliserAdresse(valeur);
  if (adresse.length < LONGUEUR_ADRESSE.min || adresse.length > LONGUEUR_ADRESSE.max) return { ok: false, erreur: "adresseInvalide" };
  if (RESERVEES.has(adresse)) return { ok: false, erreur: "adresseReservee" };
  return { ok: true, adresse };
}
