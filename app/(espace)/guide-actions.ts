"use server";

import { autoriserEcriture } from "@/lib/acces";
import { prisma } from "@/lib/prisma";

/**
 * Le guide pas à pas a été vu (ou passé) : il ne s'ouvrira plus d'office pour
 * ce compte, sur aucun appareil. Tout compte connecté ; un compte de
 * démonstration n'écrit rien (le navigateur s'en souvient seul).
 */
export async function marquerGuideVuAction(): Promise<void> {
  const acces = await autoriserEcriture();
  if (!acces) return;
  await prisma.user.updateMany({ where: { id: acces.id, guideVuLe: null }, data: { guideVuLe: new Date() } });
}
