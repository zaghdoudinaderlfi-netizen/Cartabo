import "server-only";
import type { Prisma, StatutCompte } from "@prisma/client";
import { exigerAdminPlateforme } from "./acces-compte";
import { accesOuvert, etatAbonnement, expireBientot, joursRestants } from "./abonnement-regles";
import { changerStatut, creerCompte, reinitialiserMotDePasse, type Acces as AccesRemis } from "./comptes";
import type { ErreurComptes } from "./comptes-regles";
import type { StatutDemande } from "./demandes-regles";
import { creerEtablissement, estDirectionDe, lireEtablissementAdmin, listerEtablissements } from "./etablissements";
import { prisma } from "./prisma";
import { JOURS_ACTIVITE, JOURS_CONNEXION_RECENTE, parEtablissement, pourcentage } from "./plateforme-regles";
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
//  Statistiques par établissement
// ───────────────────────────────────────────────

/**
 * Qui utilise Cartabo, école par école : comptes actifs par rôle, comptes qui
 * se sont déjà connectés, connexions des 7 derniers jours, et ce qui a été
 * saisi en 30 jours (appels, séances du cahier, notes, absences). Des
 * comptages seulement : aucun nom d'élève, aucune note ne remonte ici.
 * L'établissement de démonstration n'est pas un client : il n'y figure pas.
 */
export async function statistiquesParEtablissement(acteurId: string, maintenant: Date = new Date()) {
  await exigerAdminPlateforme(acteurId);
  const depuis = (jours: number) => new Date(maintenant.getTime() - jours * 86_400_000);
  const recent = depuis(JOURS_CONNEXION_RECENTE);
  const periode = depuis(JOURS_ACTIVITE);
  const actifs = { statut: "ACTIF" as const, isDemo: false, etablissementId: { not: null } };
  const compter = { _count: { _all: true } } as const;

  const [etablissements, parRole, dejaConnectes, connectesRecemment, dernieres, appels, seances, notes, absences] = await Promise.all([
    listerEtablissements(),
    prisma.user.groupBy({ by: ["etablissementId", "role"], where: actifs, ...compter }),
    prisma.user.groupBy({ by: ["etablissementId"], where: { ...actifs, derniereConnexionLe: { not: null } }, ...compter }),
    prisma.user.groupBy({ by: ["etablissementId"], where: { ...actifs, derniereConnexionLe: { gte: recent } }, ...compter }),
    prisma.user.groupBy({ by: ["etablissementId"], where: actifs, _max: { derniereConnexionLe: true } }),
    prisma.appel.groupBy({ by: ["etablissementId"], where: { createdAt: { gte: periode } }, ...compter }),
    prisma.seance.groupBy({ by: ["etablissementId"], where: { createdAt: { gte: periode } }, ...compter }),
    prisma.note.groupBy({ by: ["etablissementId"], where: { updatedAt: { gte: periode } }, ...compter }),
    prisma.absence.groupBy({ by: ["etablissementId"], where: { createdAt: { gte: periode } }, ...compter }),
  ]);

  const total = (lignes: { etablissementId: string | null; _count: { _all: number } }[]) => parEtablissement(lignes, (l) => l._count._all);
  const roles = (role: string) => total(parRole.filter((l) => l.role === role));
  const [eleves, enseignants, parents, direction, vieScolaire] = ["ELEVE", "ENSEIGNANT", "PARENT", "DIRECTION", "VIE_SCOLAIRE"].map(roles);
  const [tousComptes, connus, recents, nAppels, nSeances, nNotes, nAbsences] = [parRole, dejaConnectes, connectesRecemment, appels, seances, notes, absences].map(total);
  const derniere = new Map(dernieres.map((l) => [l.etablissementId, l._max.derniereConnexionLe]));

  const lignes = etablissements
    .filter((e) => !e.estDemo)
    .map((e) => {
      const comptes = tousComptes.get(e.id) ?? 0;
      const dejaVenus = connus.get(e.id) ?? 0;
      return {
        id: e.id,
        nom: e.nom,
        nomAr: e.nomAr,
        ville: e.ville,
        formule: e.formule,
        etat: etatAbonnement(e, maintenant),
        nbElevesPrevu: e.nbElevesPrevu,
        classes: e._count.classes,
        eleves: eleves.get(e.id) ?? 0,
        enseignants: enseignants.get(e.id) ?? 0,
        parents: parents.get(e.id) ?? 0,
        personnel: (direction.get(e.id) ?? 0) + (vieScolaire.get(e.id) ?? 0),
        comptes,
        dejaConnectes: dejaVenus,
        tauxActivation: pourcentage(dejaVenus, comptes),
        connectesRecemment: recents.get(e.id) ?? 0,
        derniereConnexionLe: derniere.get(e.id) ?? null,
        appels: nAppels.get(e.id) ?? 0,
        seances: nSeances.get(e.id) ?? 0,
        notes: nNotes.get(e.id) ?? 0,
        absences: nAbsences.get(e.id) ?? 0,
      };
    })
    // Les écoles les plus actives d'abord ; à égalité, les plus grandes.
    .sort((a, b) => b.connectesRecemment - a.connectesRecemment || b.eleves - a.eleves || a.nom.localeCompare(b.nom, "fr"));

  const somme = (cle: "eleves" | "enseignants" | "parents" | "comptes" | "dejaConnectes" | "connectesRecemment" | "appels" | "seances" | "notes" | "absences") => lignes.reduce((n, l) => n + l[cle], 0);
  return {
    etablissements: lignes,
    totaux: {
      eleves: somme("eleves"),
      enseignants: somme("enseignants"),
      parents: somme("parents"),
      connectesRecemment: somme("connectesRecemment"),
      tauxActivation: pourcentage(somme("dejaConnectes"), somme("comptes")),
      saisies: somme("appels") + somme("seances") + somme("notes") + somme("absences"),
    },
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

/** Règle l'adresse de la page de connexion de l'établissement (/ecole/<adresse>) ; null la retire. */
export async function reglerAdresseEtablissement(acteurId: string, id: string, adresse: string | null): Promise<Resultat> {
  const acteur = await exigerAdminPlateforme(acteurId);
  const etablissement = await etablissementCible(id);
  if (!etablissement) return echec("introuvable");
  if (adresse && (await prisma.etablissement.findFirst({ where: { adresse, NOT: { id } }, select: { id: true } }))) return echec("adresseUtilisee");

  await prisma.etablissement.update({ where: { id }, data: { adresse } });
  await journaliser(acteur, "ETABLISSEMENT_MODIFIE", { etablissement: { id, nom: etablissement.nom } });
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
