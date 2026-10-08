import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "./prisma";
import { accueilDuRole, type RoleCartabo } from "./roles";

// Contrôle d'accès côté serveur. Règles :
//  - chaque page et chaque Server Action appelle une garde de ce module, même
//    si le layout ou le middleware a déjà filtré ;
//  - le rôle, le statut et l'établissement sont relus en base à chaque requête,
//    jamais pris dans le jeton de session ;
//  - toute donnée métier est filtrée par `etablissementId`, et tout identifiant
//    reçu du navigateur est revérifié contre cet établissement.

export type Acces = {
  id: string;
  role: RoleCartabo;
  // Nul uniquement pour SUPER_ADMIN.
  etablissementId: string | null;
  isDemo: boolean;
};

export class AccesRefuse extends Error {
  constructor(message = "Accès refusé.") {
    super(message);
  }
}

/** Compte connecté, relu en base (une seule requête par rendu). Null si absent ou suspendu. */
export const utilisateurCourant = cache(async (): Promise<Acces | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, statut: true, etablissementId: true, isDemo: true },
  });
  if (!user || user.statut !== "ACTIF") return null;
  // Un compte d'établissement sans établissement n'a accès à rien.
  if (user.role !== "SUPER_ADMIN" && !user.etablissementId) return null;

  return { id: user.id, role: user.role, etablissementId: user.etablissementId, isDemo: user.isDemo };
});

/** Garde de PAGE : redirige vers la connexion, ou vers l'espace du compte s'il n'a pas le bon rôle. */
export async function exigerRole(...roles: RoleCartabo[]): Promise<Acces> {
  const acces = await utilisateurCourant();
  if (!acces) redirect("/connexion");
  if (!roles.includes(acces.role)) redirect(accueilDuRole(acces.role));
  return acces;
}

/** Garde de PAGE commune à tous les rôles. */
export async function exigerConnexion(): Promise<Acces> {
  const acces = await utilisateurCourant();
  if (!acces) redirect("/connexion");
  return acces;
}

/**
 * Garde de SERVER ACTION ou de route API qui écrit : null si le compte n'a pas
 * l'un des rôles demandés, ou s'il est en démonstration (lecture seule).
 * Sans rôle précisé : tout compte connecté.
 */
export async function autoriserEcriture(...roles: RoleCartabo[]): Promise<Acces | null> {
  const acces = await utilisateurCourant();
  if (!acces || acces.isDemo) return null;
  if (roles.length > 0 && !roles.includes(acces.role)) return null;
  return acces;
}

/** Établissement du compte ; lève si le compte n'en a pas (SUPER_ADMIN). */
export function etablissementDe(acces: Acces): string {
  if (!acces.etablissementId) throw new AccesRefuse("Ce compte n'est rattaché à aucun établissement.");
  return acces.etablissementId;
}

/** Vrai si l'enregistrement appartient à l'établissement du compte. */
export function memeEtablissement(acces: Acces, etablissementId: string | null | undefined): boolean {
  return !!acces.etablissementId && acces.etablissementId === etablissementId;
}
