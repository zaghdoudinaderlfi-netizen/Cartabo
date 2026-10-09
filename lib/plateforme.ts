import "server-only";
import type { Prisma, StatutCompte } from "@prisma/client";
import { exigerAdminPlateforme } from "./acces-compte";
import { accesOuvert, etatAbonnement, expireBientot, joursRestants } from "./abonnement-regles";
import { changerStatut, creerCompte, reinitialiserMotDePasse, type Acces as AccesRemis } from "./comptes";
import type { ErreurComptes } from "./comptes-regles";
import type { StatutDemande } from "./demandes-regles";
import { creerEtablissement, estDirectionDe, lireEtablissementAdmin, listerEtablissements } from "./etablissements";
import { prisma } from "./prisma";
import type {
  ActionJournal,
  ErreurPlateforme,
  IdentiteEtablissement,
  NouvelEtablissement,
  ReglageAbonnement,
} from "./plateforme-regles";

// Console de la plateforme (/plateforme), réservée à son administrateur.
//
// Deux vérifications côté serveur, indépendantes de l'interface :
//  1. la page ou l'action appelle une garde de lib/acces.ts (rôle relu en base) ;
//  2. chaque fonction de ce module relit elle-même le compte de l'appelant
//     (exigerAdminPlateforme) et lève s'il n'est pas administrateur.
// Aucune de ces fonctions n'est donc utilisable par un compte d'établissement,
// même si une page l'appelait par erreur. Vérifié par tests/plateforme-acces.test.ts.
//
// Toute action sensible est inscrite au journal (JournalPlateforme).

export type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; erreur: ErreurPlateforme | ErreurComptes };
const reussi = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });
const OK = reussi(undefined);
const echec = (erreur: ErreurPlateforme | ErreurComptes): { ok: false; erreur: ErreurPlateforme | ErreurComptes } => ({ ok: false, erreur });

type Acteur = { id: string; nom: string };

async function journaliser(
  acteur: Acteur,
  action: ActionJournal,
  suite: { etablissement?: { id: string; nom: string } | null; cible?: string | null; details?: Prisma.InputJsonValue } = {}
) {
  await prisma.journalPlateforme.create({
    data: {
      acteurId: acteur.id,
      acteurNom: acteur.nom,
      action,
      etablissementId: suite.etablissement?.id ?? null,
      etablissementNom: suite.etablissement?.nom ?? null,
      cible: suite.cible ?? null,
      details: suite.details,
    },
  });
}

const jour = (date: Date | null) => (date ? date.toISOString().slice(0, 10) : null);

// ───────────────────────────────────────────────
//  Tableau de bord
// ───────────────────────────────────────────────

export async function tableauDeBord(acteurId: string, maintenant: Date = new Date()) {
  await exigerAdminPlateforme(acteurId);
  const [etablissements, demandesNouvelles] = await Promise.all([
    listerEtablissements(),
    prisma.demande.count({ where: { statut: "NOUVELLE" } }),
  ]);
  // L'établissement de démonstration n'est pas un client.
  const clients = etablissements.filter((e) => !e.estDemo);
  const ouverts = clients.filter((e) => accesOuvert(e, maintenant));

  return {
    etablissements: clients.length,
    ouverts: ouverts.length,
    fermes: clients.length - ouverts.length,
    // Élèves au compte actif, dans un établissement dont l'accès est ouvert.
    elevesActifs: ouverts.reduce((n, e) => n + e._count.utilisateurs, 0),
    demandesNouvelles,
    expirent: ouverts
      .filter((e) => expireBientot(e, maintenant, 30))
      .map((e) => ({ id: e.id, nom: e.nom, nomAr: e.nomAr, finLe: e.abonnementFinLe!, jours: joursRestants(e, maintenant)! }))
      .sort((a, b) => a.jours - b.jours),
  };
}

// ───────────────────────────────────────────────
//  Demandes reçues
// ───────────────────────────────────────────────

export async function listerDemandes(acteurId: string, statut?: StatutDemande) {
  await exigerAdminPlateforme(acteurId);
  return prisma.demande.findMany({ where: statut ? { statut } : {}, orderBy: { createdAt: "desc" }, take: 200 });
}

export async function compterDemandes(acteurId: string) {
  await exigerAdminPlateforme(acteurId);
  return prisma.demande.groupBy({ by: ["statut"], _count: true });
}

export async function lireDemande(acteurId: string, id: string) {
  await exigerAdminPlateforme(acteurId);
  return prisma.demande.findUnique({ where: { id } });
}

export async function mettreAJourDemande(
  acteurId: string,
  id: string,
  donnees: { statut: StatutDemande; notes: string | null }
): Promise<Resultat> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const demande = await prisma.demande.findUnique({ where: { id }, select: { id: true, nomEtablissement: true, statut: true } });
  if (!demande) return echec("introuvable");

  await prisma.demande.update({ where: { id }, data: donnees });
  if (demande.statut !== donnees.statut) {
    await journaliser(acteur, "DEMANDE_MISE_A_JOUR", { cible: demande.nomEtablissement, details: { de: demande.statut, a: donnees.statut } });
  }
  return OK;
}

// ───────────────────────────────────────────────
//  Établissements
// ───────────────────────────────────────────────

export async function listerEtablissementsPlateforme(acteurId: string, maintenant: Date = new Date()) {
  await exigerAdminPlateforme(acteurId);
  return (await listerEtablissements()).map((e) => ({ ...e, etat: etatAbonnement(e, maintenant), jours: joursRestants(e, maintenant) }));
}

export async function lireEtablissementPlateforme(acteurId: string, id: string, maintenant: Date = new Date()) {
  await exigerAdminPlateforme(acteurId);
  const etablissement = await lireEtablissementAdmin(id);
  if (!etablissement) return null;
  const [eleves, classes, journal] = await Promise.all([
    prisma.user.count({ where: { etablissementId: id, role: "ELEVE", statut: "ACTIF" } }),
    prisma.classe.count({ where: { etablissementId: id } }),
    prisma.journalPlateforme.findMany({ where: { etablissementId: id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return { ...etablissement, etat: etatAbonnement(etablissement, maintenant), jours: joursRestants(etablissement, maintenant), eleves, classes, journal };
}

/** Crée l'établissement et son premier compte de direction. Le mot de passe provisoire n'est renvoyé qu'ici. */
export async function creerEtablissementPlateforme(
  acteurId: string,
  donnees: NouvelEtablissement
): Promise<Resultat<{ id: string; acces: AccesRemis }>> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const creation = await creerEtablissement(donnees);
  if (!creation.ok) return echec(creation.erreur);

  await journaliser(acteur, "ETABLISSEMENT_CREE", {
    etablissement: { id: creation.id, nom: donnees.nom },
    cible: donnees.direction.email,
    details: { formule: donnees.formule, statut: donnees.abonnementStatut, finLe: jour(donnees.abonnementFinLe) },
  });
  return reussi({
    id: creation.id,
    acces: {
      nomComplet: [donnees.direction.prenom, donnees.direction.nom].filter(Boolean).join(" "),
      connexion: donnees.direction.email,
      motDePasse: creation.motDePasse,
    },
  });
}

async function etablissementCible(id: string) {
  return prisma.etablissement.findUnique({
    where: { id },
    select: { id: true, nom: true, estDemo: true, formule: true, abonnementStatut: true, abonnementFinLe: true, nbElevesPrevu: true },
  });
}

export async function modifierEtablissementPlateforme(acteurId: string, id: string, donnees: IdentiteEtablissement): Promise<Resultat> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const etablissement = await etablissementCible(id);
  if (!etablissement) return echec("introuvable");

  await prisma.etablissement.update({ where: { id }, data: donnees });
  await journaliser(acteur, "ETABLISSEMENT_MODIFIE", { etablissement: { id, nom: donnees.nom } });
  return OK;
}

/**
 * Règle la formule et l'abonnement. Passer à « suspendu » ou « expiré » ferme
 * l'accès de tous les comptes de l'établissement à leur prochaine requête ;
 * aucune donnée n'est effacée. L'établissement de démonstration ne se règle pas.
 */
export async function reglerAbonnement(acteurId: string, id: string, reglage: ReglageAbonnement, maintenant: Date = new Date()): Promise<Resultat> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const etablissement = await etablissementCible(id);
  if (!etablissement) return echec("introuvable");
  if (etablissement.estDemo) return echec("demo");
  // Un essai ou un abonnement actif avec une date déjà passée serait expiré aussitôt.
  if ((reglage.abonnementStatut === "ESSAI" || reglage.abonnementStatut === "ACTIF") && !accesOuvert(reglage, maintenant)) return echec("finPassee");

  const avant = accesOuvert(etablissement, maintenant);
  await prisma.etablissement.update({ where: { id }, data: reglage });
  const apres = accesOuvert(reglage, maintenant);

  const details = {
    de: { formule: etablissement.formule, statut: etablissement.abonnementStatut, finLe: jour(etablissement.abonnementFinLe) },
    a: { formule: reglage.formule, statut: reglage.abonnementStatut, finLe: jour(reglage.abonnementFinLe) },
  };
  const action: ActionJournal = avant && !apres ? "ETABLISSEMENT_SUSPENDU" : !avant && apres ? "ETABLISSEMENT_REACTIVE" : "ABONNEMENT_MODIFIE";
  await journaliser(acteur, action, { etablissement, details });
  return OK;
}

/** Suspend l'établissement, sans toucher à sa formule ni à sa date de fin. */
export async function suspendreEtablissement(acteurId: string, id: string): Promise<Resultat> {
  await exigerAdminPlateforme(acteurId);
  const e = await etablissementCible(id);
  if (!e) return echec("introuvable");
  return reglerAbonnement(acteurId, id, { formule: e.formule, abonnementStatut: "SUSPENDU", abonnementFinLe: e.abonnementFinLe, nbElevesPrevu: e.nbElevesPrevu });
}

/** Rouvre l'accès. Refusé si la date de fin est passée : il faut d'abord la repousser. */
export async function reactiverEtablissement(acteurId: string, id: string): Promise<Resultat> {
  await exigerAdminPlateforme(acteurId);
  const e = await etablissementCible(id);
  if (!e) return echec("introuvable");
  return reglerAbonnement(acteurId, id, { formule: e.formule, abonnementStatut: "ACTIF", abonnementFinLe: e.abonnementFinLe, nbElevesPrevu: e.nbElevesPrevu });
}

// ───────────────────────────────────────────────
//  Comptes de direction
// ───────────────────────────────────────────────
// L'administrateur n'agit que sur des comptes de DIRECTION : chaque fonction
// revérifie que le compte visé en est un, dans l'établissement indiqué. Les
// autres comptes (enseignants, élèves, parents) relèvent de la direction.

export async function ajouterDirection(
  acteurId: string,
  etablissementId: string,
  direction: { nom: string; prenom: string | null; email: string }
): Promise<Resultat<AccesRemis>> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const etablissement = await etablissementCible(etablissementId);
  if (!etablissement) return echec("introuvable");

  const creation = await creerCompte(etablissementId, { role: "DIRECTION", ...direction, nomAr: null, prenomAr: null, classeId: null });
  if (!creation.ok) return creation;
  await journaliser(acteur, "DIRECTION_AJOUTEE", { etablissement, cible: direction.email });
  return creation;
}

export async function reinitialiserDirection(acteurId: string, etablissementId: string, userId: string): Promise<Resultat<AccesRemis>> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const etablissement = await etablissementCible(etablissementId);
  if (!etablissement || !(await estDirectionDe(etablissementId, userId))) return echec("introuvable");

  const resultat = await reinitialiserMotDePasse(etablissementId, acteur.id, userId);
  if (!resultat.ok) return resultat;
  // Le mot de passe n'est jamais écrit au journal : seulement le compte visé.
  await journaliser(acteur, "DIRECTION_MDP_REINITIALISE", { etablissement, cible: resultat.valeur.connexion });
  return resultat;
}

export async function changerStatutDirection(acteurId: string, etablissementId: string, userId: string, statut: StatutCompte): Promise<Resultat> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const etablissement = await etablissementCible(etablissementId);
  if (!etablissement || !(await estDirectionDe(etablissementId, userId))) return echec("introuvable");

  const resultat = await changerStatut(etablissementId, acteur.id, userId, statut);
  if (!resultat.ok) return resultat;
  const compte = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, identifiant: true } });
  await journaliser(acteur, statut === "SUSPENDU" ? "DIRECTION_SUSPENDUE" : "DIRECTION_REACTIVEE", {
    etablissement,
    cible: compte?.email ?? compte?.identifiant ?? null,
  });
  return OK;
}

// ───────────────────────────────────────────────
//  Journal
// ───────────────────────────────────────────────

export async function listerJournal(acteurId: string, limite = 200) {
  await exigerAdminPlateforme(acteurId);
  return prisma.journalPlateforme.findMany({ orderBy: { createdAt: "desc" }, take: limite });
}
