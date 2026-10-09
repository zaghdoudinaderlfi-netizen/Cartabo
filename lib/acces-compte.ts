import "server-only";
import { prisma } from "./prisma";
import { etatAbonnement } from "./abonnement-regles";
import type { RoleCartabo } from "./roles";

// Ce qu'un compte a le droit de faire, relu en base. Séparé de lib/acces.ts
// (qui lit la session) pour être testable sans session :
// tests/plateforme-acces.test.ts.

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

export type EtatCompte =
  | { type: "ok"; acces: Acces }
  // Compte absent, suspendu, ou sans établissement.
  | { type: "refuse" }
  // Abonnement de l'établissement suspendu ou expiré : le compte existe, mais
  // il ne lit ni n'écrit plus rien. Aucune donnée n'est effacée.
  | { type: "etablissementFerme"; motif: "SUSPENDU" | "EXPIRE"; role: RoleCartabo };

export async function chargerCompte(id: string, maintenant: Date = new Date()): Promise<EtatCompte> {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      role: true,
      statut: true,
      etablissementId: true,
      isDemo: true,
      etablissement: { select: { abonnementStatut: true, abonnementFinLe: true } },
    },
  });
  if (!user || user.statut !== "ACTIF") return { type: "refuse" };

  if (user.role !== "SUPER_ADMIN") {
    // Un compte d'établissement sans établissement n'a accès à rien.
    if (!user.etablissementId || !user.etablissement) return { type: "refuse" };
    const etat = etatAbonnement(user.etablissement, maintenant);
    if (etat === "SUSPENDU" || etat === "EXPIRE") return { type: "etablissementFerme", motif: etat, role: user.role };
  }

  return { type: "ok", acces: { id: user.id, role: user.role, etablissementId: user.etablissementId, isDemo: user.isDemo } };
}

/**
 * Seconde vérification des fonctions de la console (lib/plateforme.ts) : le
 * compte est relu en base et doit être un administrateur de la plateforme
 * actif. Lève sinon.
 */
export async function exigerAdminPlateforme(acteurId: string): Promise<{ id: string; nom: string }> {
  const user = await prisma.user.findUnique({
    where: { id: acteurId },
    select: { id: true, nom: true, prenom: true, role: true, statut: true, isDemo: true, etablissementId: true },
  });
  if (!user || user.role !== "SUPER_ADMIN" || user.statut !== "ACTIF" || user.isDemo || user.etablissementId) {
    throw new AccesRefuse("Réservé à l'administrateur de la plateforme.");
  }
  return { id: user.id, nom: [user.prenom, user.nom].filter(Boolean).join(" ") };
}
