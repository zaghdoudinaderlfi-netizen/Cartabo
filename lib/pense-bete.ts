import { prisma } from "@/lib/prisma";
import type { Rappel } from "@/lib/pense-bete-constants";

// Pense-bête du tableau de bord (élève et prof) — voir model PenseBete dans
// prisma/schema.prisma et components/pense-bete/. Les fonctions pures
// (validation, liens Google Agenda) sont dans lib/pense-bete-constants.ts,
// importable aussi côté client.

export async function listerRappels(userId: string): Promise<Rappel[]> {
  const rappels = await prisma.penseBete.findMany({
    where: { userId },
    // Les rappels datés d'abord, du plus proche au plus lointain.
    orderBy: [{ date: { sort: "asc", nulls: "last" } }, { heure: "asc" }, { createdAt: "asc" }],
    select: { id: true, texte: true, date: true, heure: true },
  });
  return rappels.map((r) => ({
    id: r.id,
    texte: r.texte,
    date: r.date ? r.date.toISOString().slice(0, 10) : null,
    heure: r.heure,
  }));
}
