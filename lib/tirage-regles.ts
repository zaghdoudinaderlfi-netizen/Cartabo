// Règles pures du tirage au sort et des groupes (sans base de données),
// testées par tests/tirage-regles.test.ts. Le hasard est passé en paramètre
// pour que les tests soient rejouables.

export type Alea = () => number;

/** Mélange une liste (Fisher-Yates), sans toucher à l'originale. */
export function melanger<T>(liste: readonly T[], alea: Alea = Math.random): T[] {
  const copie = [...liste];
  for (let i = copie.length - 1; i > 0; i--) {
    const j = Math.floor(alea() * (i + 1));
    [copie[i], copie[j]] = [copie[j], copie[i]];
  }
  return copie;
}

/** Tire un élément au hasard parmi ceux qui ne sont pas déjà passés ; null quand tout le monde est passé. */
export function tirer<T>(liste: readonly T[], dejaPasses: ReadonlySet<T>, alea: Alea = Math.random): T | null {
  const restants = liste.filter((x) => !dejaPasses.has(x));
  if (restants.length === 0) return null;
  return restants[Math.floor(alea() * restants.length)];
}

export const TAILLE_MIN_GROUPE = 2;
export const TAILLE_MAX_GROUPE = 10;

/**
 * Répartit une liste en groupes d'environ `taille` personnes, au hasard. Les
 * groupes sont équilibrés : leurs effectifs diffèrent d'une personne au plus,
 * et personne ne reste seul.
 */
export function faireGroupes<T>(liste: readonly T[], taille: number, alea: Alea = Math.random): T[][] {
  const t = Math.min(Math.max(Math.trunc(taille) || TAILLE_MIN_GROUPE, TAILLE_MIN_GROUPE), TAILLE_MAX_GROUPE);
  if (liste.length === 0) return [];
  // Arrondi vers le bas : un reste rejoint les groupes existants, il ne forme pas un groupe d'un seul.
  const nombre = Math.max(1, Math.floor(liste.length / t));
  const groupes: T[][] = Array.from({ length: nombre }, () => []);
  melanger(liste, alea).forEach((x, i) => groupes[i % nombre].push(x));
  return groupes;
}
