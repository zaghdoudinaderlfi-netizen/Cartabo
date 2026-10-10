// Règles pures des quiz par matière (sans base de données), testées par
// tests/quiz-regles.test.ts.

export type ErreurQuiz =
  | "acces"
  | "formulaire"
  | "formule"
  | "introuvable"
  | "titreObligatoire"
  | "titreTropLong"
  | "consigneTropLongue"
  | "enonceObligatoire"
  | "enonceTropLong"
  | "choixInsuffisants"
  | "choixTropLong"
  | "choixEnDouble"
  | "bonneReponse"
  | "explicationTropLongue"
  | "classeInconnue"
  | "trop"
  | "sansQuestion"
  | "tentativesEpuisees";

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_CONSIGNE = 500;
export const LONGUEUR_MAX_ENONCE = 500;
export const LONGUEUR_MAX_CHOIX = 200;
export const LONGUEUR_MAX_EXPLICATION = 500;
/** Quiz qu'un enseignant peut ouvrir dans une matière. */
export const QUIZ_MAX = 40;
/** Questions d'un quiz. */
export const QUESTIONS_MAX = 40;
export const CHOIX_MIN = 2;
export const CHOIX_MAX = 4;
/** Passages d'un même quiz par un élève. */
export const TENTATIVES_MAX = 10;

export type QuizSaisi = { titre: string; consigne: string };
export type QuestionSaisie = { enonce: string; choix: string[]; bonneReponse: number; explication: string };

/** Une ligne de texte : espaces repliés. */
const ligne = (valeur: string) => valeur.replace(/\s+/g, " ").trim();
/** Un texte de plusieurs lignes : retours à la ligne gardés. */
const texte = (valeur: unknown) => (typeof valeur === "string" ? valeur.replace(/\r\n?/g, "\n").trim() : valeur === null || valeur === undefined ? "" : null);

/** Titre et consigne d'un quiz. */
export function lireQuiz(champs: { titre: unknown; consigne: unknown }): { quiz: QuizSaisi } | { erreur: ErreurQuiz } {
  if (typeof champs.titre !== "string") return { erreur: "formulaire" };
  const titre = ligne(champs.titre);
  if (!titre) return { erreur: "titreObligatoire" };
  if (titre.length > LONGUEUR_MAX_TITRE) return { erreur: "titreTropLong" };
  const consigne = texte(champs.consigne);
  if (consigne === null) return { erreur: "formulaire" };
  if (consigne.length > LONGUEUR_MAX_CONSIGNE) return { erreur: "consigneTropLongue" };
  return { quiz: { titre, consigne } };
}

/**
 * Une question : son énoncé, les réponses proposées (les cases laissées vides
 * sont retirées) et le rang de la bonne, compté parmi les cases du formulaire.
 */
export function lireQuestion(champs: { enonce: unknown; choix: unknown[]; bonneReponse: unknown; explication: unknown }): { question: QuestionSaisie } | { erreur: ErreurQuiz } {
  const enonce = texte(champs.enonce);
  if (enonce === null || champs.choix.length > CHOIX_MAX || champs.choix.some((c) => typeof c !== "string")) return { erreur: "formulaire" };
  if (!enonce) return { erreur: "enonceObligatoire" };
  if (enonce.length > LONGUEUR_MAX_ENONCE) return { erreur: "enonceTropLong" };

  const cases = (champs.choix as string[]).map(ligne);
  const rangSaisi = typeof champs.bonneReponse === "string" && /^\d$/.test(champs.bonneReponse) ? Number(champs.bonneReponse) : typeof champs.bonneReponse === "number" ? champs.bonneReponse : -1;
  const choix = cases.filter(Boolean);
  if (choix.length < CHOIX_MIN) return { erreur: "choixInsuffisants" };
  if (choix.some((c) => c.length > LONGUEUR_MAX_CHOIX)) return { erreur: "choixTropLong" };
  if (new Set(choix).size !== choix.length) return { erreur: "choixEnDouble" };
  // La bonne réponse doit désigner une case remplie.
  if (!Number.isInteger(rangSaisi) || rangSaisi < 0 || rangSaisi >= cases.length || !cases[rangSaisi]) return { erreur: "bonneReponse" };
  const bonneReponse = cases.slice(0, rangSaisi).filter(Boolean).length;

  const explication = texte(champs.explication);
  if (explication === null) return { erreur: "formulaire" };
  if (explication.length > LONGUEUR_MAX_EXPLICATION) return { erreur: "explicationTropLongue" };
  return { question: { enonce, choix, bonneReponse, explication } };
}

export type ReponseCorrigee = { questionId: string; choix: number | null; juste: boolean };

/**
 * Corrige un passage : pour chaque question du quiz, la réponse donnée (nulle
 * si elle manque ou ne désigne aucun choix) et si elle est juste. Ce que le
 * navigateur envoie pour une question inconnue est ignoré.
 */
export function corriger(questions: { id: string; bonneReponse: number; choix: string[] }[], reponses: unknown): { score: number; total: number; reponses: ReponseCorrigee[] } {
  const donnees: Record<string, unknown> = reponses && typeof reponses === "object" && !Array.isArray(reponses) ? (reponses as Record<string, unknown>) : {};
  const corrigees = questions.map((q) => {
    const valeur = Object.prototype.hasOwnProperty.call(donnees, q.id) ? donnees[q.id] : null;
    const choix = typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 0 && valeur < q.choix.length ? valeur : null;
    return { questionId: q.id, choix, juste: choix === q.bonneReponse };
  });
  return { score: corrigees.filter((r) => r.juste).length, total: questions.length, reponses: corrigees };
}

/** Part de bonnes réponses, en pourcentage entier (0 pour un quiz sans question). */
export const pourcentage = (score: number, total: number) => (total > 0 ? Math.round((score / total) * 100) : 0);

/** Le meilleur passage d'une liste (le plus ancien en cas d'égalité). Null si elle est vide. */
export function meilleurPassage<T extends { score: number; total: number }>(passages: T[]): T | null {
  let meilleur: T | null = null;
  for (const p of passages) {
    if (!meilleur || p.score * meilleur.total > meilleur.score * p.total) meilleur = p;
  }
  return meilleur;
}
