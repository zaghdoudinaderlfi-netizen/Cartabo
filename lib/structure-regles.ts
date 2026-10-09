// Règles de la structure d'un établissement (années, périodes, matières,
// coefficients). Module pur, sans base de données : testé dans
// tests/structure-regles.test.ts et appelé par lib/structure.ts.

// Codes d'erreur traduits par les Server Actions (messages « structure.erreurs »).
export type ErreurStructure =
  | "acces"
  | "formulaire"
  | "introuvable"
  | "dateInvalide"
  | "datesInversees"
  | "anneeTropCourte"
  | "anneeTropLongue"
  | "anneeExistante"
  | "anneeAvecClasses"
  | "periodeHorsAnnee"
  | "periodesChevauchent"
  | "periodeCloturee"
  | "nomObligatoire"
  | "nomTropLong"
  | "niveauAvecClasses"
  | "sectionAvecClasses"
  | "sectionHorsLycee"
  | "classeExistante"
  | "classeAvecEleves"
  | "codeInvalide"
  | "matiereExistante"
  | "matiereAvecAppels"
  | "matiereAvecSeances"
  | "matiereAvecEvaluations"
  | "coefficientInvalide"
  | "enseignantInvalide"
  | "enseignementExistant";

const JOUR_MS = 24 * 3600 * 1000;
export const LONGUEUR_MAX_NOM = 80;

/** Date d'un champ HTML `type="date"` (« AAAA-MM-JJ »), à minuit UTC. */
export function parserDate(valeur: unknown): Date | null {
  if (typeof valeur !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valeur)) return null;
  const date = new Date(`${valeur}T00:00:00.000Z`);
  // « 2026-02-31 » est accepté par Date puis décalé : on le refuse.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== valeur) return null;
  return date;
}

export function dateIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** « 2026-2027 », ou « 2027 » si l'année tient dans une seule année civile. */
export function libelleAnnee(dateDebut: Date, dateFin: Date): string {
  const debut = dateDebut.getUTCFullYear();
  const fin = dateFin.getUTCFullYear();
  return debut === fin ? `${debut}` : `${debut}-${fin}`;
}

export function validerAnnee(dateDebut: Date, dateFin: Date): ErreurStructure | null {
  if (dateFin <= dateDebut) return "datesInversees";
  // En dessous, les trois trimestres par défaut n'auraient plus de sens.
  if (dateFin.getTime() - dateDebut.getTime() < 90 * JOUR_MS) return "anneeTropCourte";
  if (dateFin.getTime() - dateDebut.getTime() > 366 * JOUR_MS) return "anneeTropLongue";
  return null;
}

export type Intervalle = { dateDebut: Date; dateFin: Date };

/**
 * Une période doit tenir dans son année et ne chevaucher aucune autre période
 * de la même année (`autres` : les périodes voisines, sans celle qu'on modifie).
 */
export function validerPeriode(periode: Intervalle, annee: Intervalle, autres: Intervalle[]): ErreurStructure | null {
  if (periode.dateFin <= periode.dateDebut) return "datesInversees";
  if (periode.dateDebut < annee.dateDebut || periode.dateFin > annee.dateFin) return "periodeHorsAnnee";
  const chevauche = autres.some((a) => periode.dateDebut <= a.dateFin && a.dateDebut <= periode.dateFin);
  return chevauche ? "periodesChevauchent" : null;
}

const TRIMESTRES = [
  { nom: "1ᵉʳ trimestre", nomAr: "الثلاثي الأول" },
  { nom: "2ᵉ trimestre", nomAr: "الثلاثي الثاني" },
  { nom: "3ᵉ trimestre", nomAr: "الثلاثي الثالث" },
];

/**
 * Trois trimestres qui se suivent sans trou ni chevauchement, de longueur
 * égale : un point de départ, la direction règle ensuite les vraies dates.
 */
export function trimestresParDefaut(dateDebut: Date, dateFin: Date) {
  const jours = Math.round((dateFin.getTime() - dateDebut.getTime()) / JOUR_MS) + 1;
  const tiers = Math.floor(jours / 3);
  return TRIMESTRES.map((t, i) => ({
    ...t,
    ordre: i + 1,
    dateDebut: new Date(dateDebut.getTime() + i * tiers * JOUR_MS),
    dateFin: i === 2 ? dateFin : new Date(dateDebut.getTime() + ((i + 1) * tiers - 1) * JOUR_MS),
  }));
}

/** Nom saisi : espaces resserrés ; erreur si vide ou trop long. */
export function nettoyerNom(valeur: unknown): { nom: string } | { erreur: ErreurStructure } {
  if (typeof valeur !== "string") return { erreur: "formulaire" };
  const nom = valeur.trim().replace(/\s+/g, " ");
  if (!nom) return { erreur: "nomObligatoire" };
  if (nom.length > LONGUEUR_MAX_NOM) return { erreur: "nomTropLong" };
  return { nom };
}

/** Code de matière : majuscules, chiffres et « _ », 2 à 20 caractères. */
export function nettoyerCode(valeur: unknown): string | null {
  if (typeof valeur !== "string") return null;
  const code = valeur.trim().toUpperCase().replace(/[\s-]+/g, "_");
  return /^[A-Z0-9_]{2,20}$/.test(code) ? code : null;
}

/**
 * Coefficient saisi (virgule ou point). Chaîne vide : `null`, la matière
 * n'est pas au programme. Valeur refusée : `undefined`.
 */
export function parserCoefficient(valeur: unknown): number | null | undefined {
  if (typeof valeur !== "string") return undefined;
  const texte = valeur.trim().replace(",", ".");
  if (!texte) return null;
  if (!/^\d{1,2}(\.\d{1,2})?$/.test(texte)) return undefined;
  const coefficient = Number(texte);
  return coefficient > 0 && coefficient <= 20 ? coefficient : undefined;
}
