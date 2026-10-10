// Règles pures du suivi de l'oral (sans base de données), testées par tests/oral-regles.test.ts.

export type ErreurOral =
  | "acces"
  | "formulaire"
  | "formule"
  | "introuvable"
  | "titreObligatoire"
  | "titreTropLong"
  | "consigneTropLongue"
  | "critereManquant"
  | "critereTropLong"
  | "poidsInvalide"
  | "classeInconnue"
  | "trop"
  | "criteresFiges"
  | "incomplete"
  | "commentaireTropLong"
  | "dejaPubliee";

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_CONSIGNE = 1000;
export const LONGUEUR_MAX_CRITERE = 120;
export const LONGUEUR_MAX_COMMENTAIRE = 1000;
/** Grilles qu'un enseignant peut écrire dans une matière. */
export const GRILLES_MAX = 40;
export const CRITERES_MAX = 8;
export const POIDS_MAX = 10;
export const NOTE_SUR = 20;

/** Niveaux d'un critère, du plus faible au plus fort : c'est leur rang (0 à 4) qui est enregistré. */
export const NIVEAUX = ["insuffisant", "fragile", "satisfaisant", "tresBien", "excellent"] as const;
const NIVEAU_MAX = NIVEAUX.length - 1;

export type Critere = { id: string; nom: string; poids: number };
export type GrilleSaisie = { titre: string; consigne: string; criteres: Critere[] };
/** Identifiant du critère → rang du niveau atteint. */
export type Niveaux = Record<string, number>;

const ID_CRITERE = /^[a-z0-9-]{1,40}$/;
const texte = (valeur: unknown) => (typeof valeur === "string" ? valeur.replace(/\r\n?/g, "\n").trim() : valeur === null || valeur === undefined ? "" : null);

/**
 * Titre, consigne et critères d'une grille. Une ligne de critère sans nom est
 * ignorée ; un poids vide vaut 1. Un critère garde son identifiant s'il en a
 * un, sinon `nouvelId` lui en donne un.
 */
export function lireGrille(champs: { titre: unknown; consigne: unknown; criteres: { id: unknown; nom: unknown; poids: unknown }[] }, nouvelId: () => string): { grille: GrilleSaisie } | { erreur: ErreurOral } {
  if (typeof champs.titre !== "string") return { erreur: "formulaire" };
  const titre = champs.titre.replace(/\s+/g, " ").trim();
  if (!titre) return { erreur: "titreObligatoire" };
  if (titre.length > LONGUEUR_MAX_TITRE) return { erreur: "titreTropLong" };
  const consigne = texte(champs.consigne);
  if (consigne === null) return { erreur: "formulaire" };
  if (consigne.length > LONGUEUR_MAX_CONSIGNE) return { erreur: "consigneTropLongue" };

  const criteres: Critere[] = [];
  for (const ligne of champs.criteres) {
    if (typeof ligne.nom !== "string") return { erreur: "formulaire" };
    const nom = ligne.nom.replace(/\s+/g, " ").trim();
    if (!nom) continue;
    if (nom.length > LONGUEUR_MAX_CRITERE) return { erreur: "critereTropLong" };
    const brut = typeof ligne.poids === "string" ? ligne.poids.trim() : "";
    const poids = brut ? Number(brut) : 1;
    if (!Number.isInteger(poids) || poids < 1 || poids > POIDS_MAX) return { erreur: "poidsInvalide" };
    const connu = typeof ligne.id === "string" && ID_CRITERE.test(ligne.id) && !criteres.some((c) => c.id === ligne.id);
    criteres.push({ id: connu ? (ligne.id as string) : nouvelId(), nom, poids });
  }
  if (criteres.length === 0) return { erreur: "critereManquant" };
  if (criteres.length > CRITERES_MAX) return { erreur: "formulaire" };
  return { grille: { titre, consigne, criteres } };
}

/** Critères tels qu'ils sont enregistrés en base (JSON) : tout ce qui n'a pas la bonne forme est écarté. */
export function criteresEnregistres(valeur: unknown): Critere[] {
  if (!Array.isArray(valeur)) return [];
  return valeur.flatMap((c) => {
    if (!c || typeof c !== "object") return [];
    const { id, nom, poids } = c as Record<string, unknown>;
    return typeof id === "string" && typeof nom === "string" && typeof poids === "number" && Number.isInteger(poids) && poids >= 1 ? [{ id, nom, poids }] : [];
  });
}

/** Vrai si les deux listes ont les mêmes critères, dans le même ordre, avec les mêmes poids. */
export function memesCriteres(a: Critere[], b: Critere[]): boolean {
  return a.length === b.length && a.every((c, i) => c.id === b[i].id && c.nom === b[i].nom && c.poids === b[i].poids);
}

/**
 * Niveaux saisis pour une grille : seuls les critères de la grille sont
 * gardés, et seulement avec un rang de niveau valable. Un critère sans niveau
 * est simplement absent (grille incomplète).
 */
export function lireNiveaux(criteres: Critere[], valeurs: Record<string, unknown>): Niveaux {
  const niveaux: Niveaux = {};
  for (const c of criteres) {
    const brut = valeurs[c.id];
    const rang = typeof brut === "number" ? brut : typeof brut === "string" && /^\d$/.test(brut) ? Number(brut) : NaN;
    if (Number.isInteger(rang) && rang >= 0 && rang <= NIVEAU_MAX) niveaux[c.id] = rang;
  }
  return niveaux;
}

/**
 * Note sur 20 d'une grille : chaque critère rapporte sa part de la note selon
 * son poids, de rien (insuffisant) à tout (excellent). Arrondie au centième.
 * Nulle tant qu'un critère n'a pas de niveau.
 */
export function noteDeLaGrille(criteres: Critere[], niveaux: Niveaux): number | null {
  if (criteres.length === 0 || criteres.some((c) => !(c.id in niveaux))) return null;
  const total = criteres.reduce((s, c) => s + c.poids, 0);
  const obtenu = criteres.reduce((s, c) => s + (c.poids * niveaux[c.id]) / NIVEAU_MAX, 0);
  return Math.round((obtenu / total) * NOTE_SUR * 100) / 100;
}

/** Commentaire de l'enseignant sur un oral. */
export function lireCommentaire(valeur: unknown): { commentaire: string } | { erreur: ErreurOral } {
  const commentaire = texte(valeur);
  if (commentaire === null) return { erreur: "formulaire" };
  return commentaire.length > LONGUEUR_MAX_COMMENTAIRE ? { erreur: "commentaireTropLong" } : { commentaire };
}
