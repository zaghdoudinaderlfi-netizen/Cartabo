// Règles du menu de la cantine, sans accès à la base.

export { PAGE_CANTINE } from "./roles";
export const LONGUEUR_MAX_MENU = 600;
/** Jours de classe affichés : du lundi au samedi. */
export const JOURS_CANTINE = 6;

export type ErreurCantine = "acces" | "formulaire" | "tropLong";

/** La direction et la vie scolaire écrivent le menu ; tous les comptes de l'établissement le lisent. */
export function peutEcrireLeMenu(role: string): boolean {
  return role === "DIRECTION" || role === "VIE_SCOLAIRE";
}

const JOUR_MS = 86_400_000;

/** Le lundi de la semaine d'une date (dates à minuit UTC, comme partout dans Cartabo). */
export function lundiDe(date: Date): Date {
  const jour = date.getUTCDay() || 7;
  return new Date(date.getTime() - (jour - 1) * JOUR_MS);
}

/** La semaine montrée par défaut : celle en cours, ou la suivante quand on est dimanche (la semaine de classe est finie). */
export function lundiAffiche(aujourdHui: Date): Date {
  return aujourdHui.getUTCDay() === 0 ? new Date(aujourdHui.getTime() + JOUR_MS) : lundiDe(aujourdHui);
}

/** Les six jours de classe d'une semaine, à partir de son lundi. */
export function joursDeLaSemaine(lundi: Date): Date[] {
  return Array.from({ length: JOURS_CANTINE }, (_, i) => new Date(lundi.getTime() + i * JOUR_MS));
}

export const semaineSuivante = (lundi: Date, sens: 1 | -1) => new Date(lundi.getTime() + sens * 7 * JOUR_MS);

/** Nettoie un menu saisi : une ligne par plat, sans ligne vide. Vide = pas de menu ce jour-là. */
export function lireMenu(valeur: unknown): { texte: string } | { erreur: ErreurCantine } {
  if (valeur !== null && valeur !== undefined && typeof valeur !== "string") return { erreur: "formulaire" };
  const texte = (valeur ?? "").split(/\r?\n/).map((ligne) => ligne.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
  return texte.length > LONGUEUR_MAX_MENU ? { erreur: "tropLong" } : { texte };
}
