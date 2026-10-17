// Calendrier scolaire : jours fériés de Tunisie, semaines de l'année scolaire,
// jours sans cours. Module pur, sans base de données : testé dans
// tests/calendrier-regles.test.ts et appelé par lib/calendrier.ts et les pages
// d'emploi du temps. Toutes les dates sont à minuit UTC (colonnes @db.Date).

const JOUR_MS = 24 * 3600 * 1000;

export type TypeJourSansCours = "FERIE" | "VACANCES";
export type JourSansCours = { type: TypeJourSansCours; debut: Date; fin: Date; libelle: string; cle: string | null; estime?: boolean };
export type FerieCalcule = { cle: string; debut: Date; fin: Date; estime: boolean };

export const LONGUEUR_MAX_LIBELLE = 80;

// Fériés civils, à date fixe.
export const FERIES_FIXES = [
  { cle: "nouvel-an", mois: 1, jour: 1 },
  { cle: "independance", mois: 3, jour: 20 },
  { cle: "martyrs", mois: 4, jour: 9 },
  { cle: "fete-travail", mois: 5, jour: 1 },
  { cle: "republique", mois: 7, jour: 25 },
  { cle: "fete-femme", mois: 8, jour: 13 },
  { cle: "evacuation", mois: 10, jour: 15 },
  { cle: "revolution", mois: 12, jour: 17 },
] as const;

// Fêtes religieuses, au calendrier hégirien (mois, jour, nombre de jours chômés).
// Leur date se calcule (calendrier Umm al-Qura) mais n'est fixée qu'à
// l'observation de la lune : elle est marquée « estimée », à confirmer.
export const FERIES_RELIGIEUX = [
  { cle: "ras-am-hejri", mois: 1, jour: 1, jours: 1 },
  { cle: "mouled", mois: 3, jour: 12, jours: 1 },
  { cle: "aid-fitr", mois: 10, jour: 1, jours: 2 },
  { cle: "aid-idha", mois: 12, jour: 10, jours: 2 },
] as const;

const HEGIRIEN = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", timeZone: "UTC" });

/** Mois et jour hégiriens d'une date. */
export function dateHegirienne(date: Date): { mois: number; jour: number } {
  const parts = HEGIRIEN.formatToParts(date);
  const valeur = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { mois: valeur("month"), jour: valeur("day") };
}

export const ajouterJours = (date: Date, n: number) => new Date(date.getTime() + n * JOUR_MS);

/** Jours fériés de Tunisie entre deux dates (incluses), dans l'ordre. */
export function feriesTunisie(debut: Date, fin: Date): FerieCalcule[] {
  const feries: FerieCalcule[] = [];
  for (let d = debut; d <= fin; d = ajouterJours(d, 1)) {
    const fixe = FERIES_FIXES.find((f) => f.mois === d.getUTCMonth() + 1 && f.jour === d.getUTCDate());
    if (fixe) feries.push({ cle: fixe.cle, debut: d, fin: d, estime: false });
    const h = dateHegirienne(d);
    const religieux = FERIES_RELIGIEUX.find((f) => f.mois === h.mois && f.jour === h.jour);
    if (religieux) feries.push({ cle: religieux.cle, debut: d, fin: ajouterJours(d, religieux.jours - 1), estime: true });
  }
  return feries;
}

/** Jour de la semaine, 1 = lundi … 7 = dimanche. */
export const jourIso = (date: Date) => date.getUTCDay() || 7;

/** Lundi de la semaine d'une date. */
export const lundiDe = (date: Date) => ajouterJours(date, 1 - jourIso(date));

/** Numéro de semaine ISO 8601 (la semaine 1 contient le premier jeudi de l'année). */
export function numeroDeSemaine(date: Date): number {
  const jeudi = ajouterJours(date, 4 - jourIso(date));
  const debutAnnee = Date.UTC(jeudi.getUTCFullYear(), 0, 1);
  return Math.floor((jeudi.getTime() - debutAnnee) / JOUR_MS / 7) + 1;
}

/** Ce qui empêche les cours ce jour-là, s'il y a quelque chose : le premier jour sans cours qui le couvre. */
export function sansCoursLe(date: Date, jours: JourSansCours[]): JourSansCours | null {
  return jours.find((j) => j.debut <= date && date <= j.fin) ?? null;
}

export type Semaine = { lundi: Date; numero: number; mois: number; /** Lundi à vendredi tous sans cours. */ sansCours: boolean };

/** Semaines de l'année scolaire, de celle qui contient sa rentrée à celle qui contient sa fin. */
export function semainesDeLAnnee(annee: { dateDebut: Date; dateFin: Date }, jours: JourSansCours[]): Semaine[] {
  const semaines: Semaine[] = [];
  for (let lundi = lundiDe(annee.dateDebut); lundi <= annee.dateFin; lundi = ajouterJours(lundi, 7)) {
    const ouvrables = [0, 1, 2, 3, 4].map((i) => ajouterJours(lundi, i));
    // Le mois d'une semaine : celui de son jeudi.
    semaines.push({ lundi, numero: numeroDeSemaine(lundi), mois: ajouterJours(lundi, 3).getUTCMonth() + 1, sansCours: ouvrables.every((d) => sansCoursLe(d, jours)) });
  }
  return semaines;
}

/** Semaine demandée dans l'adresse (« AAAA-MM-JJ »), ramenée à son lundi ; sinon celle du jour. */
export function semaineDemandee(valeur: unknown, aujourdHui: Date): Date {
  if (typeof valeur === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valeur)) {
    const date = new Date(`${valeur}T00:00:00.000Z`);
    if (!Number.isNaN(date.getTime())) return lundiDe(date);
  }
  return lundiDe(aujourdHui);
}

export type ErreurCalendrier = "acces" | "formulaire" | "introuvable" | "pasDAnnee" | "dateInvalide" | "ordreDates" | "horsAnnee" | "libelleObligatoire" | "libelleTropLong";

/** Période saisie par la direction : dans l'année scolaire, début avant fin, avec un libellé. */
export function validerPeriode(
  { debut, fin, libelle }: { debut: Date; fin: Date; libelle: string },
  annee: { dateDebut: Date; dateFin: Date }
): ErreurCalendrier | null {
  if (!libelle) return "libelleObligatoire";
  if (libelle.length > LONGUEUR_MAX_LIBELLE) return "libelleTropLong";
  if (fin < debut) return "ordreDates";
  if (debut < annee.dateDebut || fin > annee.dateFin) return "horsAnnee";
  return null;
}

/** Fériés calculés qui ne sont pas encore au calendrier (même code, même premier jour). */
export function feriesAAjouter(calcules: FerieCalcule[], existants: { cle: string | null; debut: Date }[]): FerieCalcule[] {
  const deja = new Set(existants.filter((e) => e.cle).map((e) => `${e.cle}-${e.debut.getTime()}`));
  return calcules.filter((f) => !deja.has(`${f.cle}-${f.debut.getTime()}`));
}
