// Règles pures du tableau de bord (sans base de données), testées par
// tests/tableau-de-bord-regles.test.ts.

export type ErreurVisio = "acces" | "formulaire" | "formule" | "introuvable" | "lienInvalide" | "lienTropLong";

export const LONGUEUR_MAX_LIEN = 300;

/**
 * Adresse d'une salle de visioconférence : https uniquement, sans identifiant
 * ni mot de passe dans l'adresse. Une saisie vide retire le lien.
 */
export function normaliserLienVisio(valeur: unknown): { lien: string | null } | { erreur: ErreurVisio } {
  if (valeur === null || valeur === undefined) return { lien: null };
  if (typeof valeur !== "string") return { erreur: "formulaire" };
  const brut = valeur.trim();
  if (!brut) return { lien: null };
  if (brut.length > LONGUEUR_MAX_LIEN) return { erreur: "lienTropLong" };
  let url: URL;
  try {
    url = new URL(brut);
  } catch {
    return { erreur: "lienInvalide" };
  }
  if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return { erreur: "lienInvalide" };
  return { lien: url.toString() };
}

/** Clé d'un cours donné un jour : une classe, une matière, une date. */
export function cleDuCours(classeId: string, matiereId: string, date: Date): string {
  return `${classeId}|${matiereId}|${date.toISOString().slice(0, 10)}`;
}

/**
 * Cours dont l'appel a été fait mais dont le cahier de textes est resté vide :
 * un appel prouve que le cours a eu lieu. Un seul résultat par classe, matière et jour.
 */
export function coursSansCahier<A extends { classeId: string; matiereId: string | null; date: Date }>(
  appels: A[],
  seances: { classeId: string; matiereId: string; date: Date }[]
): A[] {
  const saisis = new Set(seances.map((s) => cleDuCours(s.classeId, s.matiereId, s.date)));
  const vus = new Set<string>();
  return appels.filter((a) => {
    if (!a.matiereId) return false;
    const cle = cleDuCours(a.classeId, a.matiereId, a.date);
    if (saisis.has(cle) || vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
}
