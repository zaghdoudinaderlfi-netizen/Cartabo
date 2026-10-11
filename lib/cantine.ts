import "server-only";
import { prisma } from "./prisma";
import { joursDeLaSemaine } from "./cantine-regles";

// Menu de la cantine. Chaque fonction reçoit l'établissement du compte connecté.

/** Les menus d'une semaine (lundi à samedi), par date. */
export async function lireMenusDeLaSemaine(etablissementId: string, lundi: Date) {
  const jours = joursDeLaSemaine(lundi);
  return prisma.menuCantine.findMany({
    where: { etablissementId, date: { gte: jours[0], lte: jours[jours.length - 1] } },
    select: { date: true, plats: true, platsAr: true },
  });
}

/** Enregistre les menus d'une semaine : un jour vidé perd son menu. */
export async function enregistrerMenus(etablissementId: string, menus: { date: Date; plats: string; platsAr: string }[]) {
  await prisma.$transaction(
    menus.map(({ date, plats, platsAr }) =>
      plats || platsAr
        ? prisma.menuCantine.upsert({
            where: { etablissementId_date: { etablissementId, date } },
            create: { etablissementId, date, plats, platsAr: platsAr || null },
            update: { plats, platsAr: platsAr || null },
          })
        : prisma.menuCantine.deleteMany({ where: { etablissementId, date } })
    )
  );
}
