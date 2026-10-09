// Démonstration publique : un établissement fictif en lecture seule, avec un
// compte par rôle, ouvert sans mot de passe depuis /demo. Module pur :
// importé par auth.ts, la page /demo et prisma/seed-demo.ts.

import type { RoleEtablissement } from "./comptes-regles";

export const ID_ETABLISSEMENT_DEMO = "etab-demo-cartabo";

// Le super-admin n'a pas de compte de démonstration : son espace liste les
// vrais établissements de la plateforme.
export const ROLES_DEMO: RoleEtablissement[] = ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"];

export function estRoleDemo(valeur: unknown): valeur is RoleEtablissement {
  return typeof valeur === "string" && (ROLES_DEMO as string[]).includes(valeur);
}

/** Adresse du compte de démonstration d'un rôle (domaine réservé, jamais joignable). */
export function emailDemo(role: RoleEtablissement): string {
  return `demo-${role.toLowerCase().replace("_", "-")}@cartabo-demo.invalid`;
}
