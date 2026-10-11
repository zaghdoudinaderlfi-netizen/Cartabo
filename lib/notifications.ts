import type { Prisma, TypeNotification } from "@prisma/client";
import { prisma } from "./prisma";
import { envoyerPushUtilisateur } from "./push";
import { emailConfigure, envoyerEmail } from "./email";
import { FENETRE_REGROUPEMENT_MS, preferenceParDefaut, prioriteMax, type Priorite, type TypeDeNotification } from "./notifications-regles";

// Les fonctions de lecture prennent toujours l'identifiant du compte connecté :
// un compte ne lit et ne modifie que ses propres notifications.

export type CompteParType = Record<TypeNotification, number>;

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

  const compte: CompteParType = { GENERALE: 0, NOTE: 0, ABSENCE: 0, MESSAGE: 0, DEVOIR: 0, BULLETIN: 0, ANNONCE: 0, COURS: 0 };
  for (const g of groupes) compte[g.type] = g._count;
  return compte;
}

const PAR_PAGE = 20;

/**
 * Une page de notifications, des plus récentes aux plus anciennes. Le curseur
 * est l'identifiant de la dernière ligne de la page précédente.
 */
export async function listerNotifications(userId: string, { curseur, nonLues = false, parPage = PAR_PAGE }: { curseur?: string | null; nonLues?: boolean; parPage?: number } = {}) {
  const lignes = await prisma.notification.findMany({
    where: { destinataireId: userId, ...(nonLues ? { lu: false } : {}) },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: parPage + 1,
    ...(curseur ? { cursor: { id: curseur }, skip: 1 } : {}),
  });
  const suite = lignes.length > parPage;
  const page = suite ? lignes.slice(0, parPage) : lignes;
  return { notifications: page, curseurSuivant: suite ? page[page.length - 1].id : null };
}

const LUE = () => ({ lu: true, luLe: new Date() });

export async function marquerNotificationLue(id: string, userId: string) {
  await prisma.notification.updateMany({ where: { id, destinataireId: userId, lu: false }, data: LUE() });
}

/** Marque lues toutes les notifications d'un compte, ou seulement celles d'un type, ou d'un lien. */
export async function marquerNotificationsLues(userId: string, filtre: { type?: TypeNotification; lien?: string } = {}) {
  await prisma.notification.updateMany({ where: { destinataireId: userId, lu: false, ...filtre }, data: LUE() });
}

/** Les notifications non lues à garder en bandeau : les urgentes, et les annonces importantes. */
export async function notificationsPrioritaires(userId: string) {
  return prisma.notification.findMany({
    where: { destinataireId: userId, lu: false, OR: [{ priorite: "URGENTE" }, { type: "ANNONCE", priorite: "IMPORTANTE" }] },
    orderBy: { createdAt: "desc" },
    take: 3,
  });
}

/** Ce que l'interface reçoit d'une notification. */
export type NotificationVue = {
  id: string;
  type: TypeDeNotification;
  priorite: Priorite;
  titre: string;
  corps: string | null;
  lien: string | null;
  lu: boolean;
  nombre: number;
  date: string;
};

export function versVue(n: { id: string; type: TypeNotification; priorite: Priorite; titre: string | null; message: string; corps: string | null; lien: string | null; lu: boolean; nombre: number; createdAt: Date }): NotificationVue {
  return { id: n.id, type: n.type, priorite: n.priorite, titre: n.titre ?? n.message, corps: n.corps, lien: n.lien, lu: n.lu, nombre: n.nombre, date: n.createdAt.toISOString() };
}

export type EtatNotifications = {
  /** Notifications non lues, tous types confondus : le chiffre de la cloche. */
  total: number;
  parType: CompteParType;
  /** Discussions non lues de la messagerie : le chiffre de l'entrée « Messages ». */
  messages: number;
  /** La plus récente non lue : annoncée par un toast quand elle vient d'arriver. */
  derniere: NotificationVue | null;
  prioritaires: NotificationVue[];
};

/** État des notifications d'un compte : compteurs, dernière arrivée et bandeaux. Interrogé toutes les 30 secondes. */
export async function etatDesNotifications(userId: string): Promise<EtatNotifications> {
  const [parType, messages, derniere, prioritaires] = await Promise.all([
    compterNotificationsNonLuesParType(userId),
    prisma.participantDiscussion.count({ where: { userId, nonLu: true } }),
    prisma.notification.findFirst({ where: { destinataireId: userId, lu: false }, orderBy: { createdAt: "desc" } }),
    notificationsPrioritaires(userId),
  ]);
  return {
    total: Object.values(parType).reduce((somme, n) => somme + n, 0),
    parType,
    messages,
    derniere: derniere ? versVue(derniere) : null,
    prioritaires: prioritaires.map(versVue),
  };
}

// ───────────────────────────────────────────────
//  Préférences
// ───────────────────────────────────────────────

/** Préférences enregistrées d'un compte, par type. Un type absent suit les valeurs par défaut. */
export async function lirePreferences(userId: string) {
  return prisma.notificationPreference.findMany({ where: { userId }, select: { type: true, inApp: true, push: true, email: true } });
}

/**
 * Enregistre les réglages d'un compte. Un type laissé à sa valeur par défaut
 * n'a pas de ligne : il continue de suivre les défauts, y compris la règle
 * « une annonce urgente arrive sur le téléphone ».
 */
export async function enregistrerPreferences(userId: string, role: string, reglages: { type: TypeNotification; push: boolean; email: boolean }[]) {
  await prisma.$transaction(
    reglages.map(({ type, push, email }) => {
      const defaut = preferenceParDefaut(type, "NORMALE", role);
      return defaut.push === push && defaut.email === email
        ? prisma.notificationPreference.deleteMany({ where: { userId, type } })
        : prisma.notificationPreference.upsert({ where: { userId_type: { userId, type } }, create: { userId, type, inApp: true, push, email }, update: { push, email } });
    })
  );
}

// ───────────────────────────────────────────────
//  Envoi
// ───────────────────────────────────────────────

export type ChargeNotification = {
  type: TypeDeNotification;
  titre: string;
  corps?: string;
  lien?: string;
  priorite?: Priorite;
  /** Titre quand plusieurs notifications sont regroupées : « 3 nouvelles notes en SNT ». */
  titreGroupe?: (nombre: number) => string;
  /** Étiquette du push : une notification de même étiquette remplace la précédente au lieu de s'empiler. */
  tag?: string;
};

/**
 * Service unique des notifications : crée la ligne de chaque destinataire,
 * puis envoie le push et l'email selon ses préférences.
 *
 * Deux notifications du même type sur le même lien, à moins de dix minutes
 * d'écart et non lues, sont regroupées en une seule ligne.
 *
 * L'appelant est responsable d'avoir vérifié que ces comptes appartiennent à
 * son établissement, et d'avoir écrit les textes dans leur langue.
 */
export async function notify(userIds: string[], charge: ChargeNotification) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return;
  const { type, titre, corps, lien, titreGroupe, tag } = charge;
  const priorite = charge.priorite ?? "NORMALE";

  const [comptes, preferences, recentes] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, role: true, email: true } }),
    prisma.notificationPreference.findMany({ where: { userId: { in: ids }, type } }),
    lien
      ? prisma.notification.findMany({
          where: { destinataireId: { in: ids }, type, lien, lu: false, createdAt: { gte: new Date(Date.now() - FENETRE_REGROUPEMENT_MS) } },
          orderBy: { createdAt: "desc" },
          select: { id: true, destinataireId: true, nombre: true, priorite: true },
        })
      : [],
  ]);

  const nouvelles: Prisma.NotificationCreateManyInput[] = [];
  const envois: Promise<unknown>[] = [];

  for (const compte of comptes) {
    const reglee = preferences.find((p) => p.userId === compte.id);
    const preference = reglee ?? preferenceParDefaut(type, priorite, compte.role);
    const recente = recentes.find((n) => n.destinataireId === compte.id);
    const nombre = (recente?.nombre ?? 0) + 1;
    const titreAffiche = nombre > 1 && titreGroupe ? titreGroupe(nombre) : titre;

    if (recente) {
      envois.push(
        prisma.notification.update({
          where: { id: recente.id },
          data: { nombre, titre: titreAffiche, message: titreAffiche, corps: corps ?? null, priorite: prioriteMax(recente.priorite, priorite), createdAt: new Date() },
        })
      );
    } else {
      nouvelles.push({ destinataireId: compte.id, type, priorite, titre, message: titre, corps: corps ?? null, lien: lien ?? null });
    }

    if (preference.push) {
      envois.push(envoyerPushUtilisateur(compte.id, { title: titreAffiche, body: corps ?? "", url: lien, tag: tag ?? (lien ? `${type}:${lien}` : undefined), urgent: priorite === "URGENTE" }));
    }
    if (preference.email && compte.email && emailConfigure()) {
      envois.push(envoyerEmail({ a: compte.email, sujet: `Cartabo — ${titre}`, texte: [titre, corps, lien ? `${process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ?? ""}${lien}` : ""].filter(Boolean).join("\n\n") }));
    }
  }

  if (nouvelles.length > 0) await prisma.notification.createMany({ data: nouvelles });
  // Un push ou un email qui échoue ne doit pas annuler la notification déjà enregistrée.
  await Promise.allSettled(envois);
}

/** Notification générale (compte, mot de passe…) : une simple phrase. */
export async function notifierUtilisateurs(destinataireIds: string[], message: string, { lien }: { lien?: string } = {}) {
  await notify(destinataireIds, { type: "GENERALE", titre: message, lien });
}
