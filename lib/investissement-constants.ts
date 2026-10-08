// Calculs purs des statistiques d'investissement — séparés de
// lib/investissement.ts (qui importe Prisma) pour rester importables partout.
import type { Trimestre } from "@prisma/client";

/** Jour calendaire à Paris, stocké comme minuit UTC (colonne @db.Date). */
export function jourParis(date: Date): Date {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return new Date(`${iso}T00:00:00.000Z`);
}

/**
 * Bornes [debut, fin[ d'un trimestre de l'année scolaire en cours (mêmes
 * découpages que trimestreDeDate : T1 = sept-déc, T2 = janv-mars,
 * T3 = avril-août). L'année scolaire commence en septembre.
 */
export function bornesTrimestre(trimestre: Trimestre, reference = new Date()): { debut: Date; fin: Date } {
  const anneeDebut = reference.getMonth() >= 8 ? reference.getFullYear() : reference.getFullYear() - 1;
  const utc = (annee: number, mois: number) => new Date(Date.UTC(annee, mois, 1));
  switch (trimestre) {
    case "T1":
      return { debut: utc(anneeDebut, 8), fin: utc(anneeDebut + 1, 0) };
    case "T2":
      return { debut: utc(anneeDebut + 1, 0), fin: utc(anneeDebut + 1, 3) };
    case "T3":
      return { debut: utc(anneeDebut + 1, 3), fin: utc(anneeDebut + 1, 8) };
  }
}

/** Nombre d'étoiles à partir duquel un dépôt compte comme « travail correct ». */
export const SEUIL_DEPOT_CORRECT = 3;

export const COMPOSANTES = ["depots", "quiz", "exercices", "temps"] as const;
export type Composante = (typeof COMPOSANTES)[number];

export const COMPOSANTE_LABELS: Record<Composante, string> = {
  depots: "Dépôts corrects",
  quiz: "Réussite aux quiz",
  exercices: "Exercices travaillés",
  temps: "Temps sur le site",
};

/** Poids par défaut (en %) de chaque composante dans la note suggérée. */
export const POIDS_DEFAUT: Record<Composante, number> = {
  depots: 40,
  quiz: 30,
  exercices: 15,
  temps: 15,
};

/**
 * Note orale suggérée /20 : moyenne pondérée de scores entre 0 et 1, arrondie
 * au demi-point (le prof reste libre d'ajuster).
 */
export function noteSuggeree(scores: Record<Composante, number>, poids: Record<Composante, number>): number {
  const total = COMPOSANTES.reduce((acc, c) => acc + poids[c], 0);
  if (total <= 0) return 0;
  const pondere = COMPOSANTES.reduce((acc, c) => acc + poids[c] * Math.min(1, Math.max(0, scores[c])), 0);
  return Math.round((pondere / total) * 20 * 2) / 2;
}

/** « 1 h 05 », « 12 min », « — » pour zéro. */
export function formaterDuree(secondes: number): string {
  if (secondes < 60) return secondes > 0 ? "< 1 min" : "—";
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h} h ${m.toString().padStart(2, "0")}`;
}
