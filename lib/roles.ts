// Rôles et espaces — module pur (aucune dépendance serveur) : utilisé par le
// middleware (auth.config.ts), les pages et les composants client.

export const ROLES = ["SUPER_ADMIN", "DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"] as const;
export type RoleCartabo = (typeof ROLES)[number];

// Un espace par rôle : aucun rôle n'accède à l'espace d'un autre.
export const ESPACE_DU_ROLE: Record<RoleCartabo, string> = {
  // Console de la plateforme, réservée à son administrateur.
  SUPER_ADMIN: "/plateforme",
  DIRECTION: "/direction",
  VIE_SCOLAIRE: "/vie-scolaire",
  ENSEIGNANT: "/enseignant",
  ELEVE: "/eleve",
  PARENT: "/parent",
};

// Pages communes à tous les comptes connectés.
export const PAGE_PROFIL = "/profil";
export const PAGE_NOTIFICATIONS = "/notifications";
// Messagerie de l'établissement, commune aux cinq rôles d'établissement.
export const PAGE_MESSAGES = "/messages";
// Affichée aux comptes d'un établissement suspendu ou expiré (publique : la
// page vérifie elle-même le compte).
export const PAGE_ACCES_SUSPENDU = "/acces-suspendu";
// Annonces de l'établissement reçues par le compte (lib/annonces-regles.ts).
export const PAGE_ANNONCES = "/annonces";
// Menu de la cantine, lu par tous les comptes d'un établissement (lib/cantine-regles.ts).
export const PAGE_CANTINE = "/cantine";
// Fil du compte avec le support de Cartabo (lib/support-regles.ts).
export const PAGE_SUPPORT = "/support";
const PAGES_COMMUNES = [PAGE_PROFIL, PAGE_NOTIFICATIONS, PAGE_MESSAGES, PAGE_ANNONCES, PAGE_CANTINE, PAGE_SUPPORT];

function sousChemin(pathname: string, prefixe: string) {
  return pathname === prefixe || pathname.startsWith(`${prefixe}/`);
}

export function estRole(valeur: unknown): valeur is RoleCartabo {
  return typeof valeur === "string" && (ROLES as readonly string[]).includes(valeur);
}

export function accueilDuRole(role: RoleCartabo): string {
  return ESPACE_DU_ROLE[role];
}

/** Rôle propriétaire de l'espace auquel appartient ce chemin, ou null. */
export function roleDeLEspace(pathname: string): RoleCartabo | null {
  return ROLES.find((role) => sousChemin(pathname, ESPACE_DU_ROLE[role])) ?? null;
}

export function estCheminProtege(pathname: string): boolean {
  return roleDeLEspace(pathname) !== null || PAGES_COMMUNES.some((p) => sousChemin(pathname, p));
}

export type DecisionAcces =
  | { type: "autoriser" }
  | { type: "connexion" }
  | { type: "rediriger"; vers: string };

/**
 * Décision de routage pour une navigation. Ne remplace pas les gardes de
 * lib/acces.ts appelées dans chaque page et chaque action : c'est un premier
 * filtre, sans accès à la base.
 */
export function deciderAcces(
  pathname: string,
  utilisateur: { role: unknown; doitChangerMdp?: boolean } | null | undefined
): DecisionAcces {
  if (!estCheminProtege(pathname)) return { type: "autoriser" };
  if (!utilisateur || !estRole(utilisateur.role)) return { type: "connexion" };

  // Mot de passe provisoire : à changer avant tout le reste.
  if (utilisateur.doitChangerMdp && !sousChemin(pathname, PAGE_PROFIL)) {
    return { type: "rediriger", vers: PAGE_PROFIL };
  }

  const proprietaire = roleDeLEspace(pathname);
  if (proprietaire && proprietaire !== utilisateur.role) {
    return { type: "rediriger", vers: accueilDuRole(utilisateur.role) };
  }

  return { type: "autoriser" };
}
