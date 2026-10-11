import "server-only";
import type { Prisma } from "@prisma/client";
import type { Acces } from "./acces-compte";
import { prisma } from "./prisma";
import { notify } from "./notifications";
import { PAGE_ANNONCES, rolesDeLaCible, type AnnonceSaisie, type Cible, type ErreurAnnonce } from "./annonces-regles";

// Annonces de l'établissement : écrites par la direction, lues par le public
// visé. Chaque fonction reçoit l'établissement du compte connecté.

const lienDeLAnnonce = (id: string) => `${PAGE_ANNONCES}?a=${id}`;

type Resultat = { ok: true } | { ok: false; erreur: ErreurAnnonce };

/** Comptes actifs visés par une annonce : par rôle, et par classe si elle en a une. */
async function destinataires(etablissementId: string, cible: Cible, classeId: string | null): Promise<string[]> {
  const roles = rolesDeLaCible(cible);
  const parRole: Record<string, Prisma.UserWhereInput> = {
    ELEVE: { role: "ELEVE", ...(classeId ? { classeId } : {}) },
    PARENT: { role: "PARENT", ...(classeId ? { enfants: { some: { eleve: { classeId, etablissementId } } } } : {}) },
    ENSEIGNANT: { role: "ENSEIGNANT", ...(classeId ? { enseignements: { some: { classeId } } } : {}) },
  };
  const comptes = await prisma.user.findMany({
    where: { etablissementId, statut: "ACTIF", OR: roles.map((r) => parRole[r]) },
    select: { id: true },
  });
  return comptes.map((c) => c.id);
}

/** Publie une annonce et prévient son public, avec la priorité choisie par l'auteur. */
export async function publierAnnonce(etablissementId: string, auteurId: string, saisie: AnnonceSaisie): Promise<Resultat> {
  if (saisie.classeId && !(await prisma.classe.findFirst({ where: { id: saisie.classeId, etablissementId }, select: { id: true } }))) {
    return { ok: false, erreur: "introuvable" };
  }
  const annonce = await prisma.annonce.create({ data: { etablissementId, auteurId, ...saisie }, select: { id: true } });
  try {
    await notify(await destinataires(etablissementId, saisie.cible, saisie.classeId), {
      type: "ANNONCE",
      priorite: saisie.priorite,
      titre: saisie.titre,
      corps: saisie.texte.length > 160 ? `${saisie.texte.slice(0, 159)}…` : saisie.texte,
      // Un lien par annonce : deux annonces ne se regroupent pas, et supprimer l'annonce retire ses notifications.
      lien: lienDeLAnnonce(annonce.id),
    });
  } catch (e) {
    console.error("Notification d'annonce non envoyée :", e instanceof Error ? e.message : e);
  }
  return { ok: true };
}

export async function supprimerAnnonce(etablissementId: string, annonceId: string): Promise<Resultat> {
  const { count } = await prisma.annonce.deleteMany({ where: { id: annonceId, etablissementId } });
  if (count !== 1) return { ok: false, erreur: "introuvable" };
  // Une annonce retirée ne doit plus s'annoncer : ses notifications (et son bandeau) disparaissent avec elle.
  await prisma.notification.deleteMany({ where: { type: "ANNONCE", lien: lienDeLAnnonce(annonceId), destinataire: { etablissementId } } });
  return { ok: true };
}

const CHAMPS = { id: true, titre: true, texte: true, cible: true, priorite: true, createdAt: true, classe: { select: { nom: true } } } as const;

/** Toutes les annonces de l'établissement, pour la direction. */
export async function listerAnnoncesDeLEtablissement(etablissementId: string) {
  return prisma.annonce.findMany({ where: { etablissementId }, orderBy: { createdAt: "desc" }, take: 50, select: CHAMPS });
}

/** Les annonces adressées au compte connecté : selon son rôle et, pour l'élève, le parent et l'enseignant, ses classes. */
export async function listerAnnoncesRecues(acces: Acces) {
  if (!acces.etablissementId) return [];
  const etablissementId = acces.etablissementId;
  let filtre: Prisma.AnnonceWhereInput = {};
  if (acces.role === "ELEVE" || acces.role === "PARENT" || acces.role === "ENSEIGNANT") {
    const compte = await prisma.user.findUnique({
      where: { id: acces.id },
      select: { classeId: true, enfants: { select: { eleve: { select: { classeId: true } } } }, enseignements: { select: { classeId: true } } },
    });
    const classes = [compte?.classeId, ...(compte?.enfants.map((e) => e.eleve.classeId) ?? []), ...(compte?.enseignements.map((e) => e.classeId) ?? [])].filter((c): c is string => !!c);
    const cibles = { ELEVE: "ELEVES", PARENT: "PARENTS", ENSEIGNANT: "ENSEIGNANTS" } as const;
    filtre = { cible: { in: ["TOUS", cibles[acces.role]] }, OR: [{ classeId: null }, { classeId: { in: classes } }] };
  }
  return prisma.annonce.findMany({ where: { etablissementId, ...filtre }, orderBy: { createdAt: "desc" }, take: 30, select: CHAMPS });
}
