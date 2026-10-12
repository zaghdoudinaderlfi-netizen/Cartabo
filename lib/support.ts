import "server-only";
import { createHash, randomBytes } from "crypto";
import type { Acces } from "./acces-compte";
import { prisma } from "./prisma";
import { notify } from "./notifications";
import { PAGE_SUPPORT, PAGE_SUPPORT_PLATEFORME } from "./support-regles";
import { formaterNomComplet } from "./utilisateurs";

// Support : chaque compte a un fil avec l'équipe de Cartabo (l'administration
// de la plateforme). Un compte ne lit et n'écrit que dans son propre fil ; les
// fonctions « …ParLeSupport » ne sont appelées qu'après la garde SUPER_ADMIN.

const extrait = (texte: string) => (texte.length > 120 ? `${texte.slice(0, 119)}…` : texte);

async function prevenirLeSupport(nom: string, texte: string) {
  try {
    const equipe = await prisma.user.findMany({ where: { role: "SUPER_ADMIN", statut: "ACTIF" }, select: { id: true } });
    await notify(equipe.map((u) => u.id), { type: "MESSAGE", titre: `Support — ${nom}`, titreGroupe: (n) => `Support — ${nom} (${n} messages)`, corps: extrait(texte), lien: PAGE_SUPPORT_PLATEFORME, tag: "support" });
  } catch (e) {
    console.error("Support : équipe non prévenue :", e instanceof Error ? e.message : e);
  }
}

/** Le fil du compte connecté, avec ses messages ; le lire marque les réponses comme lues. Nul s'il n'a encore rien écrit. */
export async function lireSonFil(acces: Acces) {
  const fil = await prisma.filSupport.findUnique({
    where: { userId: acces.id },
    select: { id: true, nonLusCompte: true, messages: { orderBy: { createdAt: "asc" }, take: 300, select: { id: true, duSupport: true, texte: true, createdAt: true } } },
  });
  if (fil && fil.nonLusCompte > 0 && !acces.isDemo) {
    await prisma.$transaction([
      prisma.filSupport.update({ where: { id: fil.id }, data: { nonLusCompte: 0 } }),
      prisma.notification.updateMany({ where: { destinataireId: acces.id, lien: PAGE_SUPPORT, lu: false }, data: { lu: true, luLe: new Date() } }),
    ]);
  }
  return fil;
}

/** Réponses du support que le compte n'a pas encore lues. */
export async function compterReponsesNonLues(userId: string) {
  return (await prisma.filSupport.findUnique({ where: { userId }, select: { nonLusCompte: true } }))?.nonLusCompte ?? 0;
}

/** Le compte connecté écrit au support : son fil est créé au premier message. */
export async function ecrireAuSupport(acces: Acces, texte: string) {
  const compte = await prisma.user.findUnique({ where: { id: acces.id }, select: { nom: true, prenom: true, role: true, etablissement: { select: { nom: true } } } });
  const nom = [compte ? formaterNomComplet(compte) : "", compte?.etablissement?.nom].filter(Boolean).join(" — ");
  const maintenant = new Date();
  await prisma.filSupport.upsert({
    where: { userId: acces.id },
    create: { userId: acces.id, nom, nonLusSupport: 1, dernierMessageLe: maintenant, messages: { create: { texte } } },
    update: { nom, nonLusSupport: { increment: 1 }, dernierMessageLe: maintenant, messages: { create: { texte } } },
  });
  await prevenirLeSupport(nom, texte);
}

const empreinte = (jeton: string) => createHash("sha256").update(jeton).digest("hex");

/** Un visiteur de l'accueil, sans compte, laisse un message et un moyen de le joindre. Rend le jeton de son fil, à garder dans son cookie. */
export async function ecrireEnVisiteur({ nom, contact, texte }: { nom: string; contact: string; texte: string }) {
  const jeton = randomBytes(32).toString("hex");
  await prisma.filSupport.create({ data: { nom, contact, jetonHash: empreinte(jeton), nonLusSupport: 1, messages: { create: { texte } } } });
  await prevenirLeSupport(nom, texte);
  return jeton;
}

/** Le fil du visiteur qui présente ce jeton ; `marquerLu` quand il l'a sous les yeux. Nul si le jeton ne correspond à rien. */
export async function lireFilVisiteur(jeton: string, marquerLu: boolean) {
  const fil = await prisma.filSupport.findUnique({
    where: { jetonHash: empreinte(jeton) },
    select: { id: true, nom: true, nonLusCompte: true, messages: { orderBy: { createdAt: "asc" }, take: 300, select: { id: true, duSupport: true, texte: true, createdAt: true } } },
  });
  if (!fil || !marquerLu || fil.nonLusCompte === 0) return fil;
  await prisma.filSupport.update({ where: { id: fil.id }, data: { nonLusCompte: 0 } });
  return { ...fil, nonLusCompte: 0 };
}

/** Le visiteur poursuit son fil. */
export async function poursuivreEnVisiteur(fil: { id: string; nom: string }, texte: string) {
  await prisma.filSupport.update({ where: { id: fil.id }, data: { nonLusSupport: { increment: 1 }, dernierMessageLe: new Date(), messages: { create: { texte } } } });
  await prevenirLeSupport(fil.nom, texte);
}

/** Tous les fils, les plus récents d'abord. */
export async function listerFilsParLeSupport() {
  return prisma.filSupport.findMany({
    orderBy: { dernierMessageLe: "desc" },
    take: 200,
    select: { id: true, nom: true, contact: true, userId: true, nonLusSupport: true, dernierMessageLe: true, user: { select: { role: true } }, messages: { orderBy: { createdAt: "desc" }, take: 1, select: { texte: true, duSupport: true } } },
  });
}

/** Un fil et ses messages ; l'ouvrir le marque lu par le support. */
export async function lireFilParLeSupport(filId: string) {
  const fil = await prisma.filSupport.findUnique({
    where: { id: filId },
    select: { id: true, nom: true, contact: true, userId: true, jetonHash: true, nonLusSupport: true, user: { select: { role: true, email: true } }, messages: { orderBy: { createdAt: "asc" }, take: 500, select: { id: true, duSupport: true, texte: true, createdAt: true } } },
  });
  if (fil && fil.nonLusSupport > 0) await prisma.filSupport.update({ where: { id: fil.id }, data: { nonLusSupport: 0 } });
  return fil;
}

/** Réponse du support. Le compte est prévenu ; le visiteur la lit dans la bulle de l'accueil s'il y revient avec le même navigateur. */
export async function repondreParLeSupport(filId: string, texte: string): Promise<boolean> {
  const fil = await prisma.filSupport.findUnique({ where: { id: filId }, select: { userId: true, jetonHash: true } });
  if (!fil) return false;
  await prisma.filSupport.update({
    where: { id: filId },
    data: { dernierMessageLe: new Date(), nonLusSupport: 0, ...(fil.userId || fil.jetonHash ? { nonLusCompte: { increment: 1 } } : {}), messages: { create: { texte, duSupport: true } } },
  });
  if (fil.userId) {
    await notify([fil.userId], { type: "MESSAGE", titre: "Support Cartabo", titreGroupe: (n) => `Support Cartabo (${n} messages)`, corps: extrait(texte), lien: PAGE_SUPPORT, tag: "support" }).catch((e: unknown) =>
      console.error("Support : compte non prévenu :", e instanceof Error ? e.message : e)
    );
  }
  return true;
}
