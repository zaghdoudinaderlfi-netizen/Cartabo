import { prisma } from "./prisma";

export async function listerInscriptionsEnAttente() {
  const eleves = await prisma.user.findMany({
    where: { role: "ELEVE", statut: "EN_ATTENTE", isDemo: false },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      nom: true,
      prenom: true,
      createdAt: true,
      classe: { select: { id: true, nom: true } },
    },
  });
  return eleves;
}
