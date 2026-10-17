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
  // Appel depuis l'emploi du temps (lib/edt.ts) : jour férié ou de vacances, hors de ses créneaux, avant l'heure, ou verrouillé après le cours.
  | "jourSansCours"
  | "horsEmploiDuTemps"
  | "appelPasEncore"
  | "appelVerrouille";

export type TypeMarque = "ABSENCE" | "RETARD";
/** `minutes` : durée d'un retard, si elle a été saisie. */
export type Marque = { eleveId: string; type: TypeMarque; minutes?: number | null };

// Ce qui se note en plus sur la feuille d'appel. Punition, exclusion et dispense
// se cochent ; observation et encouragement s'écrivent.
export const TYPES_REMARQUE = ["PUNITION", "EXCLUSION", "DISPENSE", "OBSERVATION", "ENCOURAGEMENT"] as const;
export type TypeRemarque = (typeof TYPES_REMARQUE)[number];
export const REMARQUES_ECRITES: readonly TypeRemarque[] = ["OBSERVATION", "ENCOURAGEMENT"];
export type Remarque = { eleveId: string; type: TypeRemarque; texte: string };
// Remarques dont les parents sont prévenus, tant que la direction n'a rien réglé (valeur par défaut de la base).
export const REMARQUES_NOTIFIEES: readonly TypeRemarque[] = ["PUNITION", "EXCLUSION", "ENCOURAGEMENT"];

export const MINUTES_RETARD_MAX = 240;
export const LONGUEUR_MAX_REMARQUE = 200;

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
  const minutes = new Map<string, number>();
  for (const [nom, valeur] of champs) {
    if (nom.startsWith("minutes-")) {
      // Champs « minutes-<id> » : un entier de 1 à 240, sinon ignoré.
      const n = typeof valeur === "string" && /^\d{1,3}$/.test(valeur) ? Number(valeur) : 0;
      if (n >= 1 && n <= MINUTES_RETARD_MAX) minutes.set(nom.slice("minutes-".length), n);
      continue;
    }
    if (!nom.startsWith("eleve-")) continue;
    const eleveId = nom.slice("eleve-".length);
    if (eleveId && (valeur === "ABSENCE" || valeur === "RETARD")) marques.set(eleveId, valeur);
  }
  return [...marques].map(([eleveId, type]) => (type === "RETARD" && minutes.has(eleveId) ? { eleveId, type, minutes: minutes.get(eleveId) } : { eleveId, type }));
}

/**
 * Remarques d'une feuille d'appel : champs « punition-<id> », « exclusion-<id> »
 * et « dispense-<id> » cochés, « observation-<id> » et « encouragement-<id> »
 * non vides (ramenés à 200 caractères).
 */
export function lireRemarques(champs: Iterable<[string, unknown]>): Remarque[] {
  const remarques = new Map<string, Remarque>();
  for (const [nom, valeur] of champs) {
    const type = TYPES_REMARQUE.find((t) => nom.startsWith(`${t.toLowerCase()}-`));
    if (!type || typeof valeur !== "string") continue;
    const eleveId = nom.slice(type.length + 1);
    const ecrite = REMARQUES_ECRITES.includes(type);
    const texte = ecrite ? valeur.trim().replace(/\s+/g, " ").slice(0, LONGUEUR_MAX_REMARQUE) : "";
    if (eleveId && (ecrite ? texte : valeur)) remarques.set(`${type}-${eleveId}`, { eleveId, type, texte });
  }
  return [...remarques.values()];
}

/** L'élève fête son anniversaire ce jour-là (un 29 février se fête le 28 les autres années). */
export function estAnniversaire(naissance: Date | null | undefined, date: Date): boolean {
  if (!naissance) return false;
  const [mois, jour] = [naissance.getUTCMonth(), naissance.getUTCDate()];
  if (mois === date.getUTCMonth() && jour === date.getUTCDate()) return true;
  const bissextile = new Date(Date.UTC(date.getUTCFullYear(), 1, 29)).getUTCMonth() === 1;
  return mois === 1 && jour === 29 && !bissextile && date.getUTCMonth() === 1 && date.getUTCDate() === 28;
}

/** Écart entre les absences enregistrées et la feuille envoyée. */
export function comparerMarques(existantes: Marque[], voulues: Marque[]) {
  const avant = new Map(existantes.map((m) => [m.eleveId, m]));
  const apres = new Map(voulues.map((m) => [m.eleveId, m.type]));
  const change = (a: Marque, b: Marque) => a.type !== b.type || (a.minutes ?? null) !== (b.minutes ?? null);
  return {
    aCreer: voulues.filter((m) => !avant.has(m.eleveId)),
    aChanger: voulues.filter((m) => avant.has(m.eleveId) && change(avant.get(m.eleveId)!, m)),
    aRetirer: existantes.filter((m) => !apres.has(m.eleveId)).map((m) => m.eleveId),
  };
}

/**
 * Remarques de la feuille qui n'étaient pas déjà notées pour cet élève à cet
 * appel (même type) : corriger une feuille ne renvoie rien de ce qui a déjà été
 * annoncé. Parmi elles, les parents ne sont prévenus que des types réglés par
 * la direction (`notifiees`).
 */
export function remarquesANotifier(
  existantes: Pick<Remarque, "eleveId" | "type">[],
  voulues: Remarque[],
  notifiees: readonly TypeRemarque[] = REMARQUES_NOTIFIEES
): Remarque[] {
  const deja = new Set(existantes.map((r) => `${r.type}-${r.eleveId}`));
  return voulues.filter((r) => notifiees.includes(r.type) && !deja.has(`${r.type}-${r.eleveId}`));
}

/** Types de remarque cochés dans le formulaire de la direction (« notifier-<TYPE> »), dans l'ordre de la feuille. */
export function lireRemarquesNotifiees(champs: Iterable<[string, unknown]>): TypeRemarque[] {
  const coches = new Set<string>();
  for (const [nom, valeur] of champs) if (nom.startsWith("notifier-") && valeur) coches.add(nom.slice("notifier-".length));
  return TYPES_REMARQUE.filter((t) => coches.has(t));
}

/** Motif d'une justification : facultatif, sans espaces superflus. */
export function nettoyerMotif(valeur: unknown): { motif: string | null } | { erreur: ErreurAbsences } {
  const motif = typeof valeur === "string" ? valeur.trim().replace(/\s+/g, " ") : "";
  if (motif.length > LONGUEUR_MAX_MOTIF) return { erreur: "motifTropLong" };
  return { motif: motif || null };
}

/** Décompte des remarques d'un élève par type, pour la page élève et parent. */
export function compterRemarques(lignes: { type: TypeRemarque }[]): Record<TypeRemarque, number> {
  const compte = Object.fromEntries(TYPES_REMARQUE.map((t) => [t, 0])) as Record<TypeRemarque, number>;
  for (const l of lignes) compte[l.type]++;
  return compte;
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
