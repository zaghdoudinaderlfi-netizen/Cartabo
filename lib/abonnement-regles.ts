// Abonnement d'un établissement : son état réel et ce qu'il ouvre. Module pur,
// testé dans tests/abonnement-regles.test.ts.
import { aujourdHui } from "./absences-regles";

export const STATUTS_ABONNEMENT = ["ESSAI", "ACTIF", "EXPIRE", "SUSPENDU"] as const;
export type StatutAbonnement = (typeof STATUTS_ABONNEMENT)[number];

export const FORMULES = ["GESTION", "GESTION_AVANCEE"] as const;
export type Formule = (typeof FORMULES)[number];

export type Abonnement = { abonnementStatut: StatutAbonnement; abonnementFinLe: Date | null };

export function estStatutAbonnement(valeur: unknown): valeur is StatutAbonnement {
  return typeof valeur === "string" && (STATUTS_ABONNEMENT as readonly string[]).includes(valeur);
}

export function estFormule(valeur: unknown): valeur is Formule {
  return typeof valeur === "string" && (FORMULES as readonly string[]).includes(valeur);
}

const JOUR_MS = 24 * 60 * 60 * 1000;

/**
 * Jours d'accès restants, le dernier jour compris (0 : c'est aujourd'hui le
 * dernier jour ; négatif : la date est passée). Null sans échéance.
 */
export function joursRestants(abonnement: Abonnement, maintenant: Date = new Date()): number | null {
  if (!abonnement.abonnementFinLe) return null;
  return Math.round((abonnement.abonnementFinLe.getTime() - aujourdHui(maintenant).getTime()) / JOUR_MS);
}

/**
 * État réel : un essai ou un abonnement actif dont la date de fin est passée
 * est expiré, même si personne n'a changé son statut. Le jour courant est
 * celui de la Tunisie.
 */
export function etatAbonnement(abonnement: Abonnement, maintenant: Date = new Date()): StatutAbonnement {
  if (abonnement.abonnementStatut === "SUSPENDU" || abonnement.abonnementStatut === "EXPIRE") return abonnement.abonnementStatut;
  const restants = joursRestants(abonnement, maintenant);
  return restants !== null && restants < 0 ? "EXPIRE" : abonnement.abonnementStatut;
}

/** Vrai si les comptes de l'établissement peuvent lire et écrire. */
export function accesOuvert(abonnement: Abonnement, maintenant: Date = new Date()): boolean {
  const etat = etatAbonnement(abonnement, maintenant);
  return etat === "ESSAI" || etat === "ACTIF";
}

/** Accès encore ouvert, mais dont l'échéance tombe dans les `jours` qui viennent. */
export function expireBientot(abonnement: Abonnement, maintenant: Date = new Date(), jours = 30): boolean {
  const restants = joursRestants(abonnement, maintenant);
  return accesOuvert(abonnement, maintenant) && restants !== null && restants <= jours;
}
