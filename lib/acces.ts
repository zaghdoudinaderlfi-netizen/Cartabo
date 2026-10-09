import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AccesRefuse, chargerCompte, type Acces, type EtatCompte } from "./acces-compte";
import { PAGE_ACCES_SUSPENDU, accueilDuRole, type RoleCartabo } from "./roles";

// Contrôle d'accès côté serveur. Règles :
//  - chaque page et chaque Server Action appelle une garde de ce module, même
//    si le layout ou le middleware a déjà filtré ;
//  - le rôle, le statut et l'établissement sont relus en base à chaque requête,
//    jamais pris dans le jeton de session ;
//  - un établissement dont l'abonnement est suspendu ou expiré ne lit ni
//    n'écrit plus rien : ses pages renvoient vers « accès suspendu », ses
//    actions sont refusées ;
//  - toute donnée métier est filtrée par `etablissementId`, et tout identifiant
//    reçu du navigateur est revérifié contre cet établissement.

export { AccesRefuse, type Acces } from "./acces-compte";

/**
 * État du compte connecté, relu en base (une seule requête par rendu) : accès
 * ouvert, refusé, ou établissement dont l'abonnement est suspendu ou expiré.
 */
export const etatDuCompteCourant = cache(async (): Promise<EtatCompte> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return { type: "refuse" };
  return chargerCompte(id);
});

/**
 * Compte connecté. Null s'il est absent ou suspendu, et aussi quand son
 * établissement est suspendu ou expiré : tout ce qui lit ou écrit passe par
 * ici, et s'arrête donc en même temps.
 */
export const utilisateurCourant = cache(async (): Promise<Acces | null> => {
  const etat = await etatDuCompteCourant();
  return etat.type === "ok" ? etat.acces : null;
});

/** Compte autorisé, ou redirection : page « accès suspendu » ou connexion. */
async function accesOuRedirection(): Promise<Acces> {
  const etat = await etatDuCompteCourant();
  if (etat.type === "etablissementFerme") redirect(PAGE_ACCES_SUSPENDU);
  if (etat.type !== "ok") redirect("/connexion");
  return etat.acces;
}

/** Garde de PAGE : redirige vers la connexion, ou vers l'espace du compte s'il n'a pas le bon rôle. */
export async function exigerRole(...roles: RoleCartabo[]): Promise<Acces> {
  const acces = await accesOuRedirection();
  if (!roles.includes(acces.role)) redirect(accueilDuRole(acces.role));
  return acces;
}

/** Garde de PAGE commune à tous les rôles. */
export async function exigerConnexion(): Promise<Acces> {
  return accesOuRedirection();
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
