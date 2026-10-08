import type { TypeNotification } from "@prisma/client";
import { prisma } from "./prisma";
import { envoyerPushUtilisateurs } from "./push";

// Les fonctions de lecture prennent toujours l'identifiant du compte connecté :
// un compte ne lit et ne modifie que ses propres notifications.

export type CompteParType = Record<TypeNotification, number>;

/** Titre de la notification push, selon son type. */
function titrePush(type: TypeNotification): string {
  if (type === "NOTE") return "📝 Cartabo";
  if (type === "ABSENCE") return "🕒 Cartabo";
  return "Cartabo";
}

export async function compterNotificationsNonLues(userId: string) {
  return prisma.notification.count({
    where: { destinataireId: userId, lu: false },
  });
}

/** Compte non lues par type — pour le son de notification côté client. */
export async function compterNotificationsNonLuesParType(userId: string): Promise<CompteParType> {
  const groupes = await prisma.notification.groupBy({
    by: ["type"],
    where: { destinataireId: userId, lu: false },
    _count: true,
  });

  const compte: CompteParType = { GENERALE: 0, NOTE: 0, ABSENCE: 0 };
  for (const g of groupes) compte[g.type] = g._count;
  return compte;
}

export async function listerNotifications(userId: string) {
  return prisma.notification.findMany({
    where: { destinataireId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function marquerNotificationLue(id: string, userId: string) {
  await prisma.notification.updateMany({
    where: { id, destinataireId: userId },
    data: { lu: true },
  });
}

/** « Tout lu » : les notifications déjà traitées sont effacées, pas seulement marquées lues. */
export async function effacerToutesNotifications(userId: string) {
  await prisma.notification.deleteMany({
    where: { destinataireId: userId },
  });
}

/**
 * Notifie des comptes précis (notification dans l'application + push).
 * L'appelant est responsable d'avoir vérifié que ces comptes appartiennent à
 * son établissement.
 */
export async function notifierUtilisateurs(
  destinataireIds: string[],
  message: string,
  { lien, type = "GENERALE" }: { lien?: string; type?: TypeNotification } = {}
) {
  const ids = [...new Set(destinataireIds)];
  if (ids.length === 0) return;

  await prisma.notification.createMany({
    data: ids.map((destinataireId) => ({ destinataireId, message, lien, type })),
  });
  await envoyerPushUtilisateurs(ids, { title: titrePush(type), body: message, url: lien });
}
