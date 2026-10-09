// Calcul des moyennes et du bulletin. Module pur, sans base de données : testé
// dans tests/bulletins-regles.test.ts et appelé par lib/bulletins.ts.
//
// Aucune règle n'est figée dans le code : les poids des types de devoirs, les
// coefficients des matières, les mentions et l'affichage du rang sont réglés
// par chaque établissement. Le calcul lui-même est toujours le suivant :
//  - moyenne d'une matière = moyenne des notes de l'élève ramenées sur 20,
//    pondérée par le poids du type de chaque évaluation (1 sans type) ;
//  - moyenne générale = moyenne des moyennes de matière, pondérée par le
//    coefficient de chaque matière (1 si le programme n'en donne pas) ;
//  - une évaluation où l'élève est absent ou non noté ne compte pas pour lui ;
//  - le rang classe les élèves par moyenne générale, les ex æquo partagent
//    le même rang.

export type ErreurBulletins =
  | "acces"
  | "formulaire"
  | "introuvable"
  | "nomObligatoire"
  | "nomTropLong"
  | "poidsInvalide"
  | "seuilInvalide"
  | "typeExistant"
  | "mentionExistante";

export const LONGUEUR_MAX_NOM = 60;
export const POIDS_MAX = 20;

/** Arrondi au centième, comme sur un bulletin. */
export function arrondir(valeur: number): number {
  return Math.round((valeur + Number.EPSILON) * 100) / 100;
}

function parserNombre(valeur: unknown): number | null {
  if (typeof valeur !== "string") return null;
  const texte = valeur.trim().replace(",", ".");
  return /^\d{1,2}(\.\d{1,2})?$/.test(texte) ? Number(texte) : null;
}

/** Poids d'un type de devoir : un nombre de 0,25 à 20. */
export function parserPoids(valeur: unknown): number | null {
  const poids = parserNombre(valeur);
  return poids !== null && poids >= 0.25 && poids <= POIDS_MAX ? poids : null;
}

/** Seuil d'une mention : une moyenne de 0 à 20. */
export function parserSeuil(valeur: unknown): number | null {
  const seuil = parserNombre(valeur);
  return seuil !== null && seuil <= 20 ? seuil : null;
}

export function nettoyerNom(valeur: unknown): { nom: string } | { erreur: ErreurBulletins } {
  const nom = typeof valeur === "string" ? valeur.trim().replace(/\s+/g, " ") : "";
  if (!nom) return { erreur: "nomObligatoire" };
  if (nom.length > LONGUEUR_MAX_NOM) return { erreur: "nomTropLong" };
  return { nom };
}

export type NotePonderee = { valeur: number; bareme: number; poids: number };

/** Moyenne d'une matière sur 20 ; null si l'élève n'a aucune note. */
export function moyenneDeLaMatiere(notes: NotePonderee[]): number | null {
  const utiles = notes.filter((n) => n.bareme > 0 && n.poids > 0);
  const poids = utiles.reduce((somme, n) => somme + n.poids, 0);
  if (poids === 0) return null;
  return arrondir(utiles.reduce((somme, n) => somme + (n.valeur / n.bareme) * 20 * n.poids, 0) / poids);
}

/** Moyenne générale sur 20 ; les matières sans moyenne ne comptent pas. Null si aucune n'en a. */
export function moyenneGenerale(matieres: { moyenne: number | null; coefficient: number }[]): number | null {
  const utiles = matieres.filter((m): m is { moyenne: number; coefficient: number } => m.moyenne !== null && m.coefficient > 0);
  const coefficients = utiles.reduce((somme, m) => somme + m.coefficient, 0);
  if (coefficients === 0) return null;
  return arrondir(utiles.reduce((somme, m) => somme + m.moyenne * m.coefficient, 0) / coefficients);
}

/**
 * Rang de chaque élève : 1 pour la meilleure moyenne, les ex æquo partagent le
 * rang, le suivant saute d'autant (1, 2, 2, 4). Un élève sans moyenne n'a pas
 * de rang.
 */
export function classer(moyennes: { eleveId: string; moyenne: number | null }[]): Map<string, number> {
  const classes = moyennes
    .filter((m): m is { eleveId: string; moyenne: number } => m.moyenne !== null)
    .sort((a, b) => b.moyenne - a.moyenne);
  const rangs = new Map<string, number>();
  classes.forEach((m, i) => {
    const precedent = classes[i - 1];
    rangs.set(m.eleveId, precedent && precedent.moyenne === m.moyenne ? rangs.get(precedent.eleveId)! : i + 1);
  });
  return rangs;
}

/** Mention dont le seuil est le plus haut sans dépasser la moyenne ; null s'il n'y en a pas. */
export function mentionPour<M extends { seuil: number }>(moyenne: number | null, mentions: M[]): M | null {
  if (moyenne === null) return null;
  return [...mentions].sort((a, b) => b.seuil - a.seuil).find((m) => moyenne >= m.seuil) ?? null;
}
