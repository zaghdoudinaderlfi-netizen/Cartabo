import "server-only";
import type { Prisma } from "@prisma/client";
import type { Acces } from "./acces-compte";
import { prisma } from "./prisma";
import { formaterNomComplet } from "./utilisateurs";
import { randomUUID } from "node:crypto";
import { adresseDEnvoi, adressesDeLecture, retirerDuStockage, tailleDansLeStockage } from "./cours-stockage";
import { TAILLE_MAX_FICHIER, TYPES_DE_FICHIER, avecNomDeTelechargement, lireFichier, type FichierSaisi } from "./cours-regles";
import { extensionDe } from "./fichiers";
import { notify } from "./notifications";
import {
  aLaMessagerie,
  cheminDeSesMessages,
  dossierDesMessages,
  extrait,
  peutJoindreUnFichier,
  rolesVisiblesEnLigne,
  peutModerer,
  repartirEnDiscussions,
  rolesJoignables,
  ROLES_MODERATION,
  ROLES_PERSONNEL,
  type ErreurMessagerie,
  type FichierJoint,
  type NouvelleDiscussion,
} from "./messagerie-regles";

// Messagerie de l'établissement.
//
// Deux règles tiennent tout :
//   1. on n'ouvre une discussion qu'avec un compte que `filtreDestinataires`
//      autorise (même établissement, compte actif, lien scolaire réel) ;
//   2. une discussion n'est lue, et on n'y répond, que si l'on en est
//      participant — chaque lecture et chaque écriture part de la ligne
//      ParticipantDiscussion du compte connecté.
// Une seule exception à la règle 2 : un message SIGNALÉ est lu, lui seul, par
// la direction et la vie scolaire de l'établissement.
// Seuls les enseignants et la direction joignent un fichier.
// Vérifié par tests/messagerie-acces.test.ts.

export type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; erreur: ErreurMessagerie };
const echec = (erreur: ErreurMessagerie): { ok: false; erreur: ErreurMessagerie } => ({ ok: false, erreur });

export const PAGE_DISCUSSION = (id: string) => `/messages/${id}`;
export const PAGE_SIGNALEMENTS = "/messages/signalements";

// ───────────────────────────────────────────────
//  Pièces jointes
// ───────────────────────────────────────────────

const VALIDITE_TELECHARGEMENT_S = 60;
type FichierVerifie = { nom: string; chemin: string; type: string; taille: number };

/** Adresse d'envoi signée pour déposer une pièce jointe, dans le dossier du compte. Refusée aux élèves, aux parents et à la vie scolaire. */
export async function preparerEnvoiFichier(acces: Acces, fichier: FichierSaisi): Promise<{ ok: true; adresse: string; chemin: string; type: string } | { ok: false; erreur: ErreurMessagerie }> {
  if (!acces.etablissementId || !peutJoindreUnFichier(acces.role)) return echec("fichierRefuse");
  try {
    const chemin = `${dossierDesMessages(acces.etablissementId, acces.id)}${randomUUID()}.${fichier.extension}`;
    return { ok: true, adresse: await adresseDEnvoi(chemin), chemin, type: fichier.type };
  } catch (e) {
    console.error("[messagerie] envoi de fichier :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/**
 * Relit les pièces jointes annoncées : le compte a le droit d'en joindre, chaque
 * chemin est dans SON dossier, le fichier existe et sa taille (relue dans le
 * stockage) est permise.
 */
async function verifierFichiers(acces: Acces, fichiers: FichierJoint[]): Promise<Resultat<FichierVerifie[]>> {
  if (fichiers.length === 0) return { ok: true, valeur: [] };
  if (!acces.etablissementId || !peutJoindreUnFichier(acces.role)) return echec("fichierRefuse");
  const verifies: FichierVerifie[] = [];
  for (const f of fichiers) {
    if (!cheminDeSesMessages(f.chemin, acces.etablissementId, acces.id, Object.keys(TYPES_DE_FICHIER))) return echec("formulaire");
    const lecture = lireFichier({ nom: f.nom, taille: 1 }); // seul le nom compte ici : la taille est relue dans le stockage
    if ("erreur" in lecture) return echec("formulaire");
    try {
      const taille = await tailleDansLeStockage(f.chemin);
      if (taille === null) return echec("introuvable");
      if (taille <= 0 || taille > TAILLE_MAX_FICHIER) {
        await retirerDuStockage([f.chemin]);
        return echec("fichierTaille");
      }
      verifies.push({ nom: lecture.fichier.nom, chemin: f.chemin, type: TYPES_DE_FICHIER[extensionDe(f.chemin)], taille });
    } catch (e) {
      console.error("[messagerie] relecture de fichier :", e instanceof Error ? e.message : e);
      return echec("stockage");
    }
  }
  return { ok: true, valeur: verifies };
}

/** Adresse de téléchargement d'une pièce jointe, pour un participant de la discussion. */
export async function adresseDuFichierJoint(acces: Acces, fichierId: string): Promise<string | null | "stockage"> {
  if (!aLaMessagerie(acces.role) || !acces.etablissementId) return null;
  const fichier = await prisma.fichierMessage.findFirst({
    where: { id: fichierId, message: { discussion: { etablissementId: acces.etablissementId, participants: { some: { userId: acces.id } } } } },
    select: { chemin: true, nom: true },
  });
  if (!fichier) return null;
  const [adresse] = await adressesDeLecture([fichier.chemin], VALIDITE_TELECHARGEMENT_S);
  return adresse ? avecNomDeTelechargement(adresse, fichier.nom) : "stockage";
}

/**
 * Les comptes à qui `acces` peut ouvrir une discussion, sous forme de filtre.
 * Nul : ce compte n'a pas de messagerie (administration de la plateforme).
 */
async function filtreDestinataires(acces: Acces): Promise<Prisma.UserWhereInput | null> {
  if (!aLaMessagerie(acces.role) || !acces.etablissementId) return null;
  const base: Prisma.UserWhereInput = { etablissementId: acces.etablissementId, statut: "ACTIF", id: { not: acces.id } };
  const personnel: Prisma.UserWhereInput = { role: { in: [...ROLES_PERSONNEL] } };

  switch (acces.role) {
    case "DIRECTION":
    case "VIE_SCOLAIRE":
      return { ...base, role: { in: [...rolesJoignables(acces.role)] } };
    case "ENSEIGNANT": {
      const mesClasses = { enseignements: { some: { enseignantId: acces.id } } };
      return {
        ...base,
        OR: [personnel, { role: "ELEVE", classe: mesClasses }, { role: "PARENT", enfants: { some: { eleve: { classe: mesClasses } } } }],
      };
    }
    case "ELEVE": {
      const moi = await prisma.user.findUnique({ where: { id: acces.id }, select: { classeId: true } });
      return {
        ...base,
        OR: [{ role: "VIE_SCOLAIRE" }, ...(moi?.classeId ? [{ role: "ENSEIGNANT" as const, enseignements: { some: { classeId: moi.classeId } } }] : [])],
      };
    }
    case "PARENT": {
      const enfants = await prisma.lienParentEleve.findMany({ where: { parentId: acces.id }, select: { eleve: { select: { classeId: true } } } });
      const classes = [...new Set(enfants.map((e) => e.eleve.classeId).filter((c): c is string => !!c))];
      return {
        ...base,
        OR: [{ role: { in: ["VIE_SCOLAIRE", "DIRECTION"] } }, ...(classes.length ? [{ role: "ENSEIGNANT" as const, enseignements: { some: { classeId: { in: classes } } } }] : [])],
      };
    }
  }
}

const CHAMPS_PERSONNE = { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true, role: true } as const;

/** Les destinataires proposés dans « Nouvelle discussion ». */
export async function destinatairesPossibles(acces: Acces) {
  const filtre = await filtreDestinataires(acces);
  if (!filtre) return [];
  return prisma.user.findMany({
    where: filtre,
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    take: 3000,
    select: {
      ...CHAMPS_PERSONNE,
      classe: { select: { nom: true } },
      enfants: { select: { eleve: { select: { nom: true, prenom: true, classe: { select: { nom: true } } } } } },
    },
  });
}

// ───────────────────────────────────────────────
//  Présence et discussions à deux (onglet de discussion)
// ───────────────────────────────────────────────

/** Un compte est « connecté » s'il est passé sur le site depuis moins de deux minutes. */
const FENETRE_PRESENCE_MS = 2 * 60 * 1000;

/** Note le passage du compte, au plus une fois par minute. Appelé par le compteur de notifications. */
export async function noterPresence(userId: string) {
  const maintenant = new Date();
  await prisma.user.updateMany({ where: { id: userId, OR: [{ vuLe: null }, { vuLe: { lt: new Date(maintenant.getTime() - 60_000) } }] }, data: { vuLe: maintenant } });
}

/**
 * Les personnes connectées que le compte peut voir : l'enseignant voit les
 * élèves de ses classes ; la direction et la vie scolaire voient le personnel.
 * Un élève ou un parent ne voit personne. Toujours limité aux personnes à qui
 * le compte a le droit d'écrire.
 */
export async function listerConnectes(acces: Acces) {
  const roles = rolesVisiblesEnLigne(acces.role);
  const filtre = roles.length > 0 ? await filtreDestinataires(acces) : null;
  if (!filtre) return [];
  return prisma.user.findMany({
    where: { AND: [filtre, { role: { in: [...roles] }, vuLe: { gte: new Date(Date.now() - FENETRE_PRESENCE_MS) } }] },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    take: 60,
    select: { ...CHAMPS_PERSONNE, classe: { select: { nom: true } } },
  });
}

/** La discussion à deux, sans objet, entre le compte et une autre personne : celle que rouvre l'onglet de discussion. */
export async function discussionADeux(acces: Acces, autreId: string): Promise<string | null> {
  if (!acces.etablissementId) return null;
  const trouvee = await prisma.discussion.findFirst({
    where: {
      etablissementId: acces.etablissementId,
      AND: [{ participants: { some: { userId: acces.id } } }, { participants: { some: { userId: autreId } } }, { participants: { every: { userId: { in: [acces.id, autreId] } } } }],
    },
    orderBy: { dernierMessageLe: "desc" },
    select: { id: true },
  });
  return trouvee?.id ?? null;
}

/** Une personne à qui le compte a le droit d'écrire, ou nul. */
export async function destinataireJoignable(acces: Acces, autreId: string) {
  const filtre = await filtreDestinataires(acces);
  if (!filtre) return null;
  return prisma.user.findFirst({ where: { AND: [filtre, { id: autreId }] }, select: { ...CHAMPS_PERSONNE, classe: { select: { nom: true } } } });
}

/** Ce qu'on montre d'un message sans texte : le nom de sa première pièce jointe. */
const apercuDe = (texte: string, fichiers: { nom: string }[]) => (texte ? extrait(texte) : fichiers[0] ? fichiers[0].nom : "");

/** Titre d'une notification qui regroupe plusieurs messages de la même discussion, dans la langue du destinataire. */
const titreDeGroupe = (langue: "fr" | "ar", nombre: number, auteur: string) => (langue === "ar" ? `${nombre} رسائل جديدة من ${auteur}` : `${nombre} nouveaux messages de ${auteur}`);

async function prevenir(destinataireIds: string[], auteur: string, texte: string, discussionId: string) {
  // Une ligne dans la cloche et, si l'appareil y est abonné, une notification sur le téléphone.
  // La ligne est marquée lue dès que la discussion est ouverte (lireDiscussion).
  try {
    const comptes = await prisma.user.findMany({ where: { id: { in: destinataireIds } }, select: { id: true, langue: true } });
    for (const langue of ["fr", "ar"] as const) {
      const ids = comptes.filter((c) => (c.langue === "AR" ? "ar" : "fr") === langue).map((c) => c.id);
      await notify(ids, {
        type: "MESSAGE",
        titre: auteur,
        titreGroupe: (nombre) => titreDeGroupe(langue, nombre, auteur),
        corps: extrait(texte, 120),
        lien: PAGE_DISCUSSION(discussionId),
        // Une étiquette par discussion : sur le téléphone, le nouveau message remplace le précédent.
        tag: `discussion:${discussionId}`,
      });
    }
  } catch (e) {
    console.error("[messagerie] notification non envoyée :", e instanceof Error ? e.message : e);
  }
}

/**
 * Ouvre une discussion (ou plusieurs : voir repartirEnDiscussions) et y écrit
 * le premier message. Renvoie l'identifiant de la première discussion créée.
 */
export async function ouvrirDiscussion(acces: Acces, saisie: NouvelleDiscussion, fichiersJoints: FichierJoint[] = []): Promise<Resultat<{ id: string; nombre: number }>> {
  const filtre = await filtreDestinataires(acces);
  if (!filtre || !acces.etablissementId) return echec("acces");
  if (!saisie.texte && fichiersJoints.length === 0) return echec("texteVide");

  const destinataires = await prisma.user.findMany({ where: { AND: [filtre, { id: { in: saisie.destinataireIds } }] }, select: { id: true, role: true } });
  // Un seul destinataire refusé annule tout : rien n'est envoyé à moitié.
  if (destinataires.length !== saisie.destinataireIds.length) return echec("destinataireRefuse");

  const fichiers = await verifierFichiers(acces, fichiersJoints);
  if (!fichiers.ok) return fichiers;

  const etablissementId = acces.etablissementId;
  const groupes = repartirEnDiscussions(destinataires);
  const creees = await prisma.$transaction(
    groupes.map((groupe) =>
      prisma.discussion.create({
        data: {
          etablissementId,
          auteurId: acces.id,
          objet: saisie.objet,
          participants: { create: [{ userId: acces.id, nonLu: false }, ...groupe.map((d) => ({ userId: d.id, nonLu: true, nonLus: 1 }))] },
          messages: { create: { auteurId: acces.id, texte: saisie.texte, fichiers: { create: fichiers.valeur } } },
        },
        select: { id: true, participants: { select: { userId: true } } },
      })
    )
  );

  const moi = await prisma.user.findUnique({ where: { id: acces.id }, select: { nom: true, prenom: true } });
  const auteur = moi ? formaterNomComplet(moi) : "";
  await Promise.all(creees.map((d) => prevenir(d.participants.map((p) => p.userId).filter((id) => id !== acces.id), auteur, apercuDe(saisie.texte, fichiers.valeur), d.id)));
  return { ok: true, valeur: { id: creees[0].id, nombre: creees.length } };
}

/** Répond dans une discussion dont on est participant. */
export async function repondre(acces: Acces, discussionId: string, texte: string, fichiersJoints: FichierJoint[] = []): Promise<Resultat> {
  if (!aLaMessagerie(acces.role) || !acces.etablissementId) return echec("acces");
  if (!texte && fichiersJoints.length === 0) return echec("texteVide");
  const place = await prisma.participantDiscussion.findFirst({
    where: { discussionId, userId: acces.id, discussion: { etablissementId: acces.etablissementId } },
    select: { discussionId: true },
  });
  if (!place) return echec("introuvable");
  const fichiers = await verifierFichiers(acces, fichiersJoints);
  if (!fichiers.ok) return fichiers;

  const maintenant = new Date();
  const [, , , autres, moi] = await prisma.$transaction([
    prisma.messageDiscussion.create({ data: { discussionId, auteurId: acces.id, texte, createdAt: maintenant, fichiers: { create: fichiers.valeur } } }),
    prisma.discussion.update({ where: { id: discussionId }, data: { dernierMessageLe: maintenant } }),
    prisma.participantDiscussion.updateMany({ where: { discussionId, userId: { not: acces.id } }, data: { nonLu: true, nonLus: { increment: 1 } } }),
    prisma.participantDiscussion.findMany({ where: { discussionId, userId: { not: acces.id }, user: { statut: "ACTIF" } }, select: { userId: true } }),
    prisma.user.findUnique({ where: { id: acces.id }, select: { nom: true, prenom: true } }),
  ]);
  await prevenir(autres.map((a) => a.userId), moi ? formaterNomComplet(moi) : "", apercuDe(texte, fichiers.valeur), discussionId);
  return { ok: true, valeur: undefined };
}

/** Les discussions du compte, la plus récente d'abord, avec leur dernier message. */
export async function listerDiscussions(acces: Acces) {
  if (!aLaMessagerie(acces.role) || !acces.etablissementId) return [];
  const lignes = await prisma.participantDiscussion.findMany({
    where: { userId: acces.id, discussion: { etablissementId: acces.etablissementId } },
    orderBy: { discussion: { dernierMessageLe: "desc" } },
    take: 200,
    select: {
      nonLu: true,
      nonLus: true,
      discussion: {
        select: {
          id: true,
          objet: true,
          dernierMessageLe: true,
          _count: { select: { messages: true } },
          participants: { where: { userId: { not: acces.id } }, select: { user: { select: { ...CHAMPS_PERSONNE, classe: { select: { nom: true } } } } } },
          messages: { orderBy: { createdAt: "desc" }, take: 1, select: { texte: true, auteurId: true, fichiers: { take: 1, select: { nom: true } } } },
        },
      },
    },
  });
  return lignes.map(({ nonLu, nonLus, discussion }) => ({
    id: discussion.id,
    objet: discussion.objet,
    dernierMessageLe: discussion.dernierMessageLe,
    nombre: discussion._count.messages,
    nonLu,
    // Une discussion non lue d'avant le compteur compte pour un message.
    nonLus: nonLu ? Math.max(nonLus, 1) : 0,
    autres: discussion.participants.map((p) => p.user),
    apercu: discussion.messages[0] ? apercuDe(discussion.messages[0].texte, discussion.messages[0].fichiers) : "",
    dernierDeMoi: discussion.messages[0]?.auteurId === acces.id,
  }));
}

/** Une discussion et ses messages, pour un participant ; l'ouvrir la marque lue. Nul sinon. */
export async function lireDiscussion(acces: Acces, discussionId: string) {
  if (!aLaMessagerie(acces.role) || !acces.etablissementId) return null;
  const place = await prisma.participantDiscussion.findFirst({
    where: { discussionId, userId: acces.id, discussion: { etablissementId: acces.etablissementId } },
    select: {
      nonLu: true,
      nonLus: true,
      discussion: {
        select: {
          id: true,
          objet: true,
          participants: { select: { user: { select: { ...CHAMPS_PERSONNE, classe: { select: { nom: true } } } } } },
          messages: {
            orderBy: { createdAt: "asc" },
            take: 500,
            select: {
              id: true,
              texte: true,
              createdAt: true,
              auteurId: true,
              fichiers: { orderBy: { createdAt: "asc" }, select: { id: true, nom: true, type: true, taille: true } },
              // Seulement son propre signalement : on ne sait pas qui d'autre a signalé.
              signalements: { where: { auteurId: acces.id }, select: { id: true } },
            },
          },
        },
      },
    },
  });
  if (!place) return null;
  if (place.nonLu) {
    await prisma.$transaction([
      prisma.participantDiscussion.update({ where: { discussionId_userId: { discussionId, userId: acces.id } }, data: { nonLu: false, nonLus: 0 } }),
      // Les notifications de cette discussion n'ont plus rien à annoncer.
      prisma.notification.updateMany({ where: { destinataireId: acces.id, lien: PAGE_DISCUSSION(discussionId), lu: false }, data: { lu: true, luLe: new Date() } }),
    ]);
  }
  // Messages arrivés depuis la dernière lecture : le fil pose son séparateur « Nouveaux messages » devant le premier.
  return { ...place.discussion, nouveaux: place.nonLu ? Math.max(place.nonLus, 1) : 0, participants: place.discussion.participants.map((p) => p.user) };
}

/** Nombre de discussions non lues : la pastille du menu. */
export async function compterDiscussionsNonLues(userId: string) {
  return prisma.participantDiscussion.count({ where: { userId, nonLu: true } });
}

// ───────────────────────────────────────────────
//  Signalement
// ───────────────────────────────────────────────

/**
 * Signale un message d'une discussion dont on est participant (pas le sien).
 * La direction et la vie scolaire sont prévenues ; l'auteur du message ne l'est pas.
 */
export async function signalerMessage(acces: Acces, messageId: string, motif: string): Promise<Resultat> {
  if (!aLaMessagerie(acces.role) || !acces.etablissementId) return echec("acces");
  const message = await prisma.messageDiscussion.findFirst({
    where: { id: messageId, discussion: { etablissementId: acces.etablissementId, participants: { some: { userId: acces.id } } } },
    select: { id: true, auteurId: true },
  });
  if (!message) return echec("introuvable");
  if (message.auteurId === acces.id) return echec("sonMessage");
  if (await prisma.signalementMessage.findUnique({ where: { messageId_auteurId: { messageId, auteurId: acces.id } }, select: { id: true } })) return echec("dejaSignale");

  await prisma.signalementMessage.create({ data: { messageId, auteurId: acces.id, motif } });
  const moderation = await prisma.user.findMany({
    where: { etablissementId: acces.etablissementId, statut: "ACTIF", role: { in: [...ROLES_MODERATION] }, id: { not: acces.id } },
    select: { id: true },
  });
  await notify(moderation.map((u) => u.id), { type: "MESSAGE", priorite: "IMPORTANTE", titre: "Un message a été signalé dans la messagerie.", titreGroupe: (nombre) => `${nombre} messages ont été signalés dans la messagerie.`, lien: PAGE_SIGNALEMENTS }).catch((e: unknown) =>
    console.error("[messagerie] signalement non notifié :", e instanceof Error ? e.message : e)
  );
  return { ok: true, valeur: undefined };
}

const moderateur = (acces: Acces) => (peutModerer(acces.role) && acces.etablissementId ? acces.etablissementId : null);

/** Les messages signalés de l'établissement, à traiter d'abord. Réservé à la direction et à la vie scolaire. */
export async function listerSignalements(acces: Acces) {
  const etablissementId = moderateur(acces);
  if (!etablissementId) return [];
  const personne = { select: { ...CHAMPS_PERSONNE, classe: { select: { nom: true } } } };
  return prisma.signalementMessage.findMany({
    where: { message: { discussion: { etablissementId } } },
    orderBy: [{ traiteLe: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
    take: 200,
    select: {
      id: true,
      motif: true,
      createdAt: true,
      traiteLe: true,
      auteur: personne,
      traitePar: { select: CHAMPS_PERSONNE },
      message: { select: { texte: true, createdAt: true, auteur: personne, fichiers: { select: { nom: true } }, discussion: { select: { objet: true } } } },
    },
  });
}

export async function compterSignalementsOuverts(acces: Acces) {
  const etablissementId = moderateur(acces);
  if (!etablissementId) return 0;
  return prisma.signalementMessage.count({ where: { traiteLe: null, message: { discussion: { etablissementId } } } });
}

/** Classe un signalement une fois traité. Le message lui-même n'est ni modifié ni supprimé. */
export async function classerSignalement(acces: Acces, id: string): Promise<Resultat> {
  const etablissementId = moderateur(acces);
  if (!etablissementId) return echec("acces");
  const { count } = await prisma.signalementMessage.updateMany({
    where: { id, traiteLe: null, message: { discussion: { etablissementId } } },
    data: { traiteLe: new Date(), traiteParId: acces.id },
  });
  return count ? { ok: true, valeur: undefined } : echec("introuvable");
}
