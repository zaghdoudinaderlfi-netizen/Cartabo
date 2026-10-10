// Emploi du temps — règles pures (aucune dépendance serveur), testées par
// tests/edt-regles.test.ts.

/** Jours de classe : 1 = lundi … 6 = samedi. */
export const JOURS_EDT = [1, 2, 3, 4, 5, 6] as const;
/** Première heure de début et dernière heure de fin d'un cours. */
export const HEURE_DEBUT_MIN = 8;
export const HEURE_FIN_MAX = 19;
export const DUREES_EDT = [1, 2, 3, 4] as const;
export const SALLE_MAX = 30;

/** L'appel s'ouvre 5 minutes avant le cours et se verrouille 15 minutes après sa fin. */
export const APPEL_AVANCE_MIN = 5;
export const APPEL_TOLERANCE_MIN = 15;

export type ErreurEdt = "acces" | "formulaire" | "introuvable" | "jourInvalide" | "heureInvalide" | "dureeInvalide" | "salleTropLongue" | "classeOccupee" | "enseignantOccupe" | "salleOccupee";
export type Creneau = { jour: number; heure: number; duree: number };
export type CreneauSaisi = Creneau & { enseignementId: string; salle: string };

const entier = (valeur: unknown): number | null => (typeof valeur === "string" && /^\d{1,2}$/.test(valeur) ? Number(valeur) : null);

/** Le créneau d'un formulaire : un jour de classe, une heure de début, une durée qui ne dépasse pas la fin de la journée. */
export function lireCreneau(champs: { enseignementId: unknown; jour: unknown; heure: unknown; duree: unknown; salle: unknown }): ({ ok: true } & CreneauSaisi) | { ok: false; erreur: ErreurEdt } {
  const refus = (erreur: ErreurEdt) => ({ ok: false as const, erreur });
  if (typeof champs.enseignementId !== "string" || !champs.enseignementId) return refus("formulaire");
  const jour = entier(champs.jour);
  if (jour === null || !(JOURS_EDT as readonly number[]).includes(jour)) return refus("jourInvalide");
  const heure = entier(champs.heure);
  if (heure === null || heure < HEURE_DEBUT_MIN || heure >= HEURE_FIN_MAX) return refus("heureInvalide");
  const duree = entier(champs.duree);
  if (duree === null || !(DUREES_EDT as readonly number[]).includes(duree) || heure + duree > HEURE_FIN_MAX) return refus("dureeInvalide");
  if (champs.salle !== null && champs.salle !== undefined && typeof champs.salle !== "string") return refus("formulaire");
  const salle = (champs.salle ?? "").replace(/\s+/g, " ").trim();
  if (salle.length > SALLE_MAX) return refus("salleTropLongue");
  return { ok: true, enseignementId: champs.enseignementId, jour, heure, duree, salle };
}

/** Deux créneaux du même jour dont les heures se recouvrent. Deux cours qui se suivent ne se chevauchent pas. */
export function seChevauchent(a: Creneau, b: Creneau): boolean {
  return a.jour === b.jour && a.heure < b.heure + b.duree && b.heure < a.heure + a.duree;
}

/** Jour de la semaine d'une date du calendrier scolaire (minuit UTC) : 1 = lundi … 7 = dimanche. */
export function jourDeLaSemaine(date: Date): number {
  return date.getUTCDay() || 7;
}

/** Minutes écoulées depuis minuit, à l'heure de Tunis. */
export function minutesDeTunis(maintenant: Date = new Date()): number {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(maintenant).split(":").map(Number);
  return h * 60 + m;
}

export type EtatAppel = "aVenir" | "ouvert" | "ferme";

/** Où en est la fenêtre d'appel d'un créneau d'AUJOURD'HUI : pas encore ouverte, ouverte, ou verrouillée. */
export function etatDeLAppel(creneau: { heure: number; duree: number }, minutes: number): EtatAppel {
  if (minutes < creneau.heure * 60 - APPEL_AVANCE_MIN) return "aVenir";
  if (minutes > (creneau.heure + creneau.duree) * 60 + APPEL_TOLERANCE_MIN) return "ferme";
  return "ouvert";
}

/** « 08:00 – 10:00 » : même écriture en français et en arabe. */
export function formaterPlage(creneau: { heure: number; duree: number }): string {
  const h = (n: number) => `${String(n).padStart(2, "0")}:00`;
  return `${h(creneau.heure)} – ${h(creneau.heure + creneau.duree)}`;
}

/** Une couleur stable par matière, parmi les huit teintes de la charte. */
export const TEINTES_EDT = ["cahier", "notes", "cours", "absences", "messages", "reglages", "quiz", "liens"] as const;
export function teinteDe(matiereId: string): (typeof TEINTES_EDT)[number] {
  let somme = 0;
  for (const c of matiereId) somme = (somme * 31 + c.charCodeAt(0)) >>> 0;
  return TEINTES_EDT[somme % TEINTES_EDT.length];
}
