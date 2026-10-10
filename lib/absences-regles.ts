// Règles des absences et des retards. Module pur, sans base de données : testé
// dans tests/absences-regles.test.ts et appelé par lib/absences.ts.

// Codes d'erreur traduits par les Server Actions (messages « absences.erreurs »).
export type ErreurAbsences =
  | "acces"
  | "formulaire"
  | "introuvable"
  | "dateInvalide"
  | "dateFuture"
  | "dateHorsAnnee"
  | "appelTropAncien"
  | "heureInvalide"
  | "creneauPris"
  | "eleveHorsClasse"
  | "motifTropLong"
  // Appel depuis l'emploi du temps (lib/edt.ts) : hors de ses créneaux, avant l'heure, ou verrouillé après le cours.
  | "horsEmploiDuTemps"
  | "appelPasEncore"
  | "appelVerrouille";

export type TypeMarque = "ABSENCE" | "RETARD";
export type Marque = { eleveId: string; type: TypeMarque };

const JOUR_MS = 24 * 3600 * 1000;

// Heures de début de cours proposées pour l'appel (8 h à 18 h).
export const HEURES_DE_COURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] as const;

// Un enseignant corrige ses appels pendant une semaine ; ensuite, la
// justification passe par la vie scolaire.
export const JOURS_DE_CORRECTION = 7;

export const LONGUEUR_MAX_MOTIF = 200;

/** Jour courant en Tunisie, à minuit UTC (format des dates du calendrier scolaire). */
export function aujourdHui(maintenant: Date = new Date()): Date {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(maintenant);
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Heure courante en Tunisie, ramenée à une heure de cours proposée. */
export function heureDeCoursCourante(maintenant: Date = new Date()): number {
  const heure = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", hourCycle: "h23" }).format(maintenant)
  );
  const premiere = HEURES_DE_COURS[0];
  const derniere = HEURES_DE_COURS[HEURES_DE_COURS.length - 1];
  return Math.min(Math.max(heure, premiere), derniere);
}

export function parserHeure(valeur: unknown): number | null {
  const heure = typeof valeur === "string" && /^\d{1,2}$/.test(valeur) ? Number(valeur) : NaN;
  return (HEURES_DE_COURS as readonly number[]).includes(heure) ? heure : null;
}

/** « 08:00 » : même écriture en français et en arabe. */
export function formaterHeure(heure: number): string {
  return `${String(heure).padStart(2, "0")}:00`;
}

/** La date d'un appel : dans l'année scolaire de la classe, ni future, ni trop ancienne. */
export function validerDateAppel(
  date: Date,
  annee: { dateDebut: Date; dateFin: Date },
  jour: Date = aujourdHui(),
  joursDeCorrection: number = JOURS_DE_CORRECTION
): ErreurAbsences | null {
  if (date > jour) return "dateFuture";
  if (date < annee.dateDebut || date > annee.dateFin) return "dateHorsAnnee";
  if (jour.getTime() - date.getTime() > joursDeCorrection * JOUR_MS) return "appelTropAncien";
  return null;
}

/**
 * Marques d'une feuille d'appel : champs « eleve-<id> » valant « ABSENCE » ou
 * « RETARD » (toute autre valeur : présent). Un même élève ne compte qu'une fois.
 */
export function lireMarques(champs: Iterable<[string, unknown]>): Marque[] {
  const marques = new Map<string, TypeMarque>();
  for (const [nom, valeur] of champs) {
    if (!nom.startsWith("eleve-")) continue;
    const eleveId = nom.slice("eleve-".length);
    if (eleveId && (valeur === "ABSENCE" || valeur === "RETARD")) marques.set(eleveId, valeur);
  }
  return [...marques].map(([eleveId, type]) => ({ eleveId, type }));
}

/** Écart entre les absences enregistrées et la feuille envoyée. */
export function comparerMarques(existantes: Marque[], voulues: Marque[]) {
  const avant = new Map(existantes.map((m) => [m.eleveId, m.type]));
  const apres = new Map(voulues.map((m) => [m.eleveId, m.type]));
  return {
    aCreer: voulues.filter((m) => !avant.has(m.eleveId)),
    aChanger: voulues.filter((m) => avant.has(m.eleveId) && avant.get(m.eleveId) !== m.type),
    aRetirer: existantes.filter((m) => !apres.has(m.eleveId)).map((m) => m.eleveId),
  };
}

/** Motif d'une justification : facultatif, sans espaces superflus. */
export function nettoyerMotif(valeur: unknown): { motif: string | null } | { erreur: ErreurAbsences } {
  const motif = typeof valeur === "string" ? valeur.trim().replace(/\s+/g, " ") : "";
  if (motif.length > LONGUEUR_MAX_MOTIF) return { erreur: "motifTropLong" };
  return { motif: motif || null };
}

/** Décompte d'une liste d'absences, pour les en-têtes des pages élève et parent. */
export function compterAbsences(lignes: { type: TypeMarque; statut: "NON_JUSTIFIEE" | "JUSTIFIEE" }[]) {
  const absences = lignes.filter((l) => l.type === "ABSENCE");
  return {
    absences: absences.length,
    retards: lignes.length - absences.length,
    nonJustifiees: absences.filter((l) => l.statut === "NON_JUSTIFIEE").length,
  };
}
