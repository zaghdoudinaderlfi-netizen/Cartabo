import "server-only";
import { Prisma, type StatutJustification, type TypeAbsence } from "@prisma/client";
import { prisma } from "./prisma";
import { regleDAppel } from "./edt";
import {
  comparerMarques,
  validerDateAppel,
  type ErreurAbsences,
  remarquesANotifier,
  type Marque,
  type Remarque,
  type TypeRemarque,
} from "./absences-regles";

// Absences et retards : appel par l'enseignant, justification par la vie
// scolaire ou la direction, consultation par l'élève et ses parents.
//
// Deux règles, vérifiées par tests/absences-acces.test.ts :
//  - isolement : chaque fonction reçoit l'établissement de l'appelant
//    (lib/acces.ts) et ne lit ni n'écrit rien hors de lui ;
//  - périmètre : en plus de l'établissement, les fonctions de l'enseignant, de
//    l'élève et du parent reçoivent l'identifiant du compte connecté. Un
//    enseignant n'atteint que les classes où il enseigne, un élève que ses
//    propres absences, un parent que celles des élèves qui lui sont liés.
// Hors périmètre, la réponse est « introuvable », comme si rien n'existait.

export type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; erreur: ErreurAbsences };

const reussi = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });
const echec = (erreur: ErreurAbsences): { ok: false; erreur: ErreurAbsences } => ({ ok: false, erreur });

function estDoublon(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

const NOM_ELEVE = { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
// Sur la feuille d'appel : le délégué et l'anniversaire sont signalés devant le nom.
const ELEVE_DE_LA_FEUILLE = { ...NOM_ELEVE, delegue: true, dateNaissance: true } as const;
const DETAIL_FEUILLE = { absences: { select: { eleveId: true, type: true, minutes: true } }, remarques: { select: { eleveId: true, type: true, texte: true } } } as const;

type Feuille = { marques: Marque[]; remarques?: Remarque[] };

/** Les élèves cités sur la feuille (marques et remarques) sont-ils tous de cette classe ? */
async function tousDeLaClasse(etablissementId: string, classeId: string, { marques, remarques = [] }: Feuille) {
  const ids = [...new Set([...marques, ...remarques].map((m) => m.eleveId))];
  const trouves = await prisma.user.count({ where: { classeId, etablissementId, role: "ELEVE", id: { in: ids } } });
  return trouves === ids.length;
}

/**
 * Écrit la feuille d'un appel : seul ce qui change est touché pour les absences,
 * les remarques sont remplacées. Renvoie les absences nouvelles et les remarques
 * nouvelles dont les parents sont à prévenir.
 */
async function ecrireFeuille(tx: Prisma.TransactionClient, etablissementId: string, appelId: string, existantes: Marque[], { marques, remarques = [] }: Feuille) {
  const { aCreer, aChanger, aRetirer } = comparerMarques(existantes, marques);
  await tx.absence.deleteMany({ where: { appelId, eleveId: { in: aRetirer } } });
  for (const m of aChanger) {
    await tx.absence.updateMany({ where: { appelId, eleveId: m.eleveId }, data: { type: m.type, minutes: m.minutes ?? null } });
  }
  await tx.absence.createMany({ data: aCreer.map((m) => ({ etablissementId, appelId, eleveId: m.eleveId, type: m.type, minutes: m.minutes ?? null })) });
  const [remarquesAvant, etablissement] = await Promise.all([
    tx.remarqueAppel.findMany({ where: { appelId }, select: { eleveId: true, type: true } }),
    tx.etablissement.findUnique({ where: { id: etablissementId }, select: { remarquesNotifiees: true } }),
  ]);
  await tx.remarqueAppel.deleteMany({ where: { appelId } });
  await tx.remarqueAppel.createMany({ data: remarques.map((r) => ({ etablissementId, appelId, eleveId: r.eleveId, type: r.type, texte: r.texte })) });
  return { nouvelles: aCreer, remarquesNouvelles: remarquesANotifier(remarquesAvant, remarques, etablissement?.remarquesNotifiees ?? []) };
}

const DETAIL_ABSENCE = {
  id: true,
  type: true,
  minutes: true,
  statut: true,
  motif: true,
  appel: {
    select: {
      date: true,
      heure: true,
      matiere: { select: { nom: true, nomAr: true } },
    },
  },
} as const;

const PLUS_RECENTES_D_ABORD = [{ appel: { date: "desc" } }, { appel: { heure: "desc" } }] as const;

// ───────────────────────────────────────────────
//  Enseignant : appel de ses classes
// ───────────────────────────────────────────────

/** Classes et matières de l'enseignant, pour l'année en cours. */
export function listerEnseignementsDe(etablissementId: string, enseignantId: string) {
  return prisma.enseignement.findMany({
    where: { enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }, { matiere: { nom: "asc" } }],
    select: {
      id: true,
      classe: { select: { id: true, nom: true, _count: { select: { eleves: true } } } },
      matiere: { select: { id: true, nom: true, nomAr: true } },
    },
  });
}

/** Derniers appels faits par l'enseignant. */
export function listerAppelsDe(etablissementId: string, enseignantId: string) {
  return prisma.appel.findMany({
    where: { etablissementId, enseignantId },
    orderBy: [{ date: "desc" }, { heure: "desc" }],
    take: 15,
    select: {
      id: true,
      date: true,
      heure: true,
      classe: { select: { id: true, nom: true } },
      matiere: { select: { id: true, nom: true, nomAr: true } },
      absences: { select: { type: true } },
    },
  });
}

/**
 * Feuille d'appel d'une classe pour un jour et une heure : ses élèves et, si
 * l'appel a déjà été fait, ce qui a été noté. Null si l'enseignant n'enseigne
 * pas dans cette classe.
 */
export async function lireFeuilleAppel(
  etablissementId: string,
  enseignantId: string,
  { classeId, date, heure }: { classeId: string; date: Date; heure: number }
) {
  const classe = await prisma.classe.findFirst({
    where: { id: classeId, etablissementId, enseignements: { some: { enseignantId } } },
    select: {
      id: true,
      nom: true,
      anneeScolaire: { select: { dateDebut: true, dateFin: true } },
      enseignements: {
        where: { enseignantId },
        orderBy: { matiere: { nom: "asc" } },
        select: { matiere: { select: { id: true, nom: true, nomAr: true } } },
      },
      eleves: {
        where: { role: "ELEVE", statut: "ACTIF" },
        orderBy: [{ nom: "asc" }, { prenom: "asc" }],
        select: ELEVE_DE_LA_FEUILLE,
      },
    },
  });
  if (!classe) return null;

  const appel = await prisma.appel.findUnique({
    where: { classeId_date_heure: { classeId: classe.id, date, heure } },
    select: {
      id: true,
      matiereId: true,
      enseignantId: true,
      matiere: { select: { nom: true, nomAr: true } },
      ...DETAIL_FEUILLE,
    },
  });

  return { classe, matieres: classe.enseignements.map((e) => e.matiere), eleves: classe.eleves, appel };
}

export type AppelEnregistre = {
  appelId: string;
  /** Élèves nouvellement notés absents ou en retard : leurs parents sont à prévenir. */
  nouvelles: Marque[];
  /** Remarques nouvellement notées, des types que la direction a choisi de notifier : les parents sont à prévenir aussi. */
  remarquesNouvelles: Remarque[];
};

/**
 * Enregistre la feuille d'appel : les élèves cités sont absents ou en retard,
 * les autres présents. Renvoyer une feuille corrige l'appel existant ; une
 * absence qui ne change pas garde sa justification.
 */
export async function enregistrerAppel(
  etablissementId: string,
  enseignantId: string,
  { classeId, matiereId, date, heure, ...feuille }: { classeId: string; matiereId: string; date: Date; heure: number } & Feuille
): Promise<Resultat<AppelEnregistre>> {
  // L'enseignement prouve à la fois la classe, la matière et le droit d'appel.
  const enseignement = await prisma.enseignement.findFirst({
    where: { classeId, matiereId, enseignantId, classe: { etablissementId } },
    select: { classe: { select: { id: true, anneeScolaire: { select: { dateDebut: true, dateFin: true } } } } },
  });
  if (!enseignement) return echec("introuvable");

  const erreurDate = validerDateAppel(date, enseignement.classe.anneeScolaire);
  if (erreurDate) return echec(erreurDate);
  // Avec un emploi du temps, l'appel ne se fait que pendant le cours ; ensuite il est verrouillé.
  const refus = await regleDAppel(etablissementId, enseignantId, { classeId, matiereId, date, heure });
  if (refus) return echec(refus);

  if (!(await tousDeLaClasse(etablissementId, classeId, feuille))) return echec("eleveHorsClasse");

  try {
    return await prisma.$transaction(async (tx) => {
      const existant = await tx.appel.findUnique({
        where: { classeId_date_heure: { classeId, date, heure } },
        select: { id: true, matiereId: true, absences: { select: { eleveId: true, type: true, minutes: true } } },
      });
      // Le créneau appartient au cours qui l'a pris : un autre cours ne l'écrase pas.
      // Un créneau ouvert par la vie scolaire (sans matière) est repris par ce cours.
      if (existant?.matiereId && existant.matiereId !== matiereId) return echec("creneauPris");

      const appel = existant
        ? await tx.appel.update({ where: { id: existant.id }, data: { enseignantId, matiereId }, select: { id: true } })
        : await tx.appel.create({ data: { etablissementId, classeId, matiereId, enseignantId, date, heure }, select: { id: true } });

      const ecrit = await ecrireFeuille(tx, etablissementId, appel.id, existant?.absences ?? [], feuille);
      return reussi({ appelId: appel.id, ...ecrit });
    });
  } catch (e) {
    // Deux enseignants ont pris le même créneau au même instant.
    if (estDoublon(e)) return echec("creneauPris");
    throw e;
  }
}

/**
 * Appel fait ou corrigé par la vie scolaire (ou la direction) : pour un cours
 * de l'établissement, à n'importe quelle date passée de l'année scolaire, sans
 * fenêtre horaire. L'enseignant qui avait fait l'appel reste noté.
 */
export async function enregistrerAppelParVieScolaire(
  etablissementId: string,
  { classeId, matiereId, date, heure, ...feuille }: { classeId: string; matiereId: string; date: Date; heure: number } & Feuille
): Promise<Resultat<AppelEnregistre>> {
  const enseignement = await prisma.enseignement.findFirst({
    where: { classeId, matiereId, classe: { etablissementId } },
    select: { classe: { select: { anneeScolaire: { select: { dateDebut: true, dateFin: true } } } } },
  });
  if (!enseignement) return echec("introuvable");
  const erreurDate = validerDateAppel(date, enseignement.classe.anneeScolaire, undefined, Infinity);
  if (erreurDate) return echec(erreurDate);

  if (!(await tousDeLaClasse(etablissementId, classeId, feuille))) return echec("eleveHorsClasse");

  try {
    return await prisma.$transaction(async (tx) => {
      const existant = await tx.appel.findUnique({
        where: { classeId_date_heure: { classeId, date, heure } },
        select: { id: true, matiereId: true, absences: { select: { eleveId: true, type: true, minutes: true } } },
      });
      if (existant?.matiereId && existant.matiereId !== matiereId) return echec("creneauPris");
      const appel = existant
        ? await tx.appel.update({ where: { id: existant.id }, data: { matiereId }, select: { id: true } })
        : await tx.appel.create({ data: { etablissementId, classeId, matiereId, date, heure }, select: { id: true } });

      const ecrit = await ecrireFeuille(tx, etablissementId, appel.id, existant?.absences ?? [], feuille);
      return reussi({ appelId: appel.id, ...ecrit });
    });
  } catch (e) {
    if (estDoublon(e)) return echec("creneauPris");
    throw e;
  }
}

/** Feuille d'appel d'un cours, pour la vie scolaire : les élèves de la classe et ce qui est déjà noté. */
export async function lireFeuillePourVieScolaire(etablissementId: string, { classeId, date, heure }: { classeId: string; date: Date; heure: number }) {
  const [eleves, appel] = await Promise.all([
    prisma.user.findMany({ where: { classeId, etablissementId, role: "ELEVE", statut: "ACTIF" }, orderBy: [{ nom: "asc" }, { prenom: "asc" }], select: ELEVE_DE_LA_FEUILLE }),
    prisma.appel.findFirst({ where: { etablissementId, classeId, date, heure }, select: { matiereId: true, enseignant: { select: { nom: true, prenom: true, nomAr: true, prenomAr: true } }, ...DETAIL_FEUILLE } }),
  ]);
  return { eleves, appel };
}

/** Parents à prévenir pour ces élèves : parentId, langue et prénom de l'élève. */
export async function parentsAPrevenir(etablissementId: string, eleveIds: string[]) {
  if (eleveIds.length === 0) return [];
  const liens = await prisma.lienParentEleve.findMany({
    where: {
      eleveId: { in: eleveIds },
      eleve: { etablissementId },
      parent: { etablissementId, role: "PARENT", statut: "ACTIF" },
    },
    select: {
      eleveId: true,
      parent: { select: { id: true, langue: true } },
      eleve: { select: { nom: true, prenom: true, nomAr: true, prenomAr: true } },
    },
  });
  return liens;
}

// ───────────────────────────────────────────────
//  Vie scolaire et direction : suivi et justification
// ───────────────────────────────────────────────

export type FiltreAbsences = { statut?: StatutJustification; type?: TypeAbsence; classeId?: string };

const LIMITE_SUIVI = 200;

/** Absences et retards de l'établissement, les plus récents d'abord (200 au plus). */
export function listerAbsences(etablissementId: string, { statut, type, classeId }: FiltreAbsences = {}) {
  return prisma.absence.findMany({
    where: { etablissementId, statut, type, appel: classeId ? { classeId } : undefined },
    orderBy: [...PLUS_RECENTES_D_ABORD, { eleve: { nom: "asc" } }],
    take: LIMITE_SUIVI,
    select: {
      ...DETAIL_ABSENCE,
      eleve: { select: NOM_ELEVE },
      appel: { select: { ...DETAIL_ABSENCE.appel.select, classe: { select: { id: true, nom: true } } } },
    },
  });
}

/** Nombre d'absences (hors retards) non justifiées dans l'établissement. */
export function compterAbsencesAJustifier(etablissementId: string) {
  return prisma.absence.count({ where: { etablissementId, type: "ABSENCE", statut: "NON_JUSTIFIEE" } });
}

/** Classes de l'année en cours, pour le filtre du suivi. */
export function listerClassesDuSuivi(etablissementId: string) {
  return prisma.classe.findMany({
    where: { etablissementId, anneeScolaire: { courante: true } },
    orderBy: [{ niveau: { ordre: "asc" } }, { nom: "asc" }],
    select: { id: true, nom: true },
  });
}

/** Élèves d'une classe de l'établissement, pour le signalement d'une absence. */
export function listerElevesDuSuivi(etablissementId: string, classeId: string) {
  return prisma.user.findMany({
    where: { etablissementId, classeId, role: "ELEVE", statut: "ACTIF" },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: NOM_ELEVE,
  });
}

/**
 * Absence ou retard signalé par la vie scolaire ou la direction, hors appel
 * d'un enseignant (parent qui prévient, élève renvoyé chez lui…). Le créneau
 * de la classe est créé s'il n'existe pas ; une absence déjà notée à ce
 * créneau prend le type signalé.
 */
export async function signalerAbsence(
  etablissementId: string,
  { eleveId, date, heure, type }: { eleveId: string; date: Date; heure: number; type: TypeAbsence }
): Promise<Resultat<{ nouvelle: boolean }>> {
  const eleve = await prisma.user.findFirst({
    where: { id: eleveId, etablissementId, role: "ELEVE", classe: { etablissementId } },
    select: { classe: { select: { id: true, anneeScolaire: { select: { dateDebut: true, dateFin: true } } } } },
  });
  if (!eleve?.classe) return echec("introuvable");
  const { id: classeId, anneeScolaire } = eleve.classe;

  // Pas de délai de correction ici : la vie scolaire régularise aussi le passé.
  const erreurDate = validerDateAppel(date, anneeScolaire, undefined, Infinity);
  if (erreurDate) return echec(erreurDate);

  return prisma.$transaction(async (tx) => {
    const appel = await tx.appel.upsert({
      where: { classeId_date_heure: { classeId, date, heure } },
      update: {},
      create: { etablissementId, classeId, date, heure },
      select: { id: true },
    });
    const existante = await tx.absence.findUnique({ where: { appelId_eleveId: { appelId: appel.id, eleveId } }, select: { id: true } });
    if (existante) await tx.absence.update({ where: { id: existante.id }, data: { type } });
    else await tx.absence.create({ data: { etablissementId, appelId: appel.id, eleveId, type } });
    return reussi({ nouvelle: !existante });
  });
}

/** Justifie une absence (avec son motif) ou retire sa justification. */
export async function definirJustification(
  etablissementId: string,
  acteurId: string,
  absenceId: string,
  { justifiee, motif }: { justifiee: boolean; motif: string | null }
): Promise<Resultat> {
  const { count } = await prisma.absence.updateMany({
    where: { id: absenceId, etablissementId },
    data: justifiee
      ? { statut: "JUSTIFIEE", motif, justifieeParId: acteurId, justifieeLe: new Date() }
      : { statut: "NON_JUSTIFIEE", motif: null, justifieeParId: null, justifieeLe: null },
  });
  return count ? reussi(undefined) : echec("introuvable");
}

// ───────────────────────────────────────────────
//  Élève et parent : consultation
// ───────────────────────────────────────────────

/** Absences et retards de l'élève lui-même. */
export function listerAbsencesDeLEleve(etablissementId: string, eleveId: string) {
  return prisma.absence.findMany({
    where: { etablissementId, eleveId },
    orderBy: [...PLUS_RECENTES_D_ABORD],
    take: LIMITE_SUIVI,
    select: DETAIL_ABSENCE,
  });
}

/** Élèves liés à ce parent. */
export async function listerEnfants(etablissementId: string, parentId: string) {
  const liens = await prisma.lienParentEleve.findMany({
    where: { parentId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } },
    orderBy: { eleve: { prenom: "asc" } },
    select: { eleve: { select: { ...NOM_ELEVE, classe: { select: { nom: true } } } } },
  });
  return liens.map((l) => l.eleve);
}

/** Cet élève est-il lié à ce parent, dans cet établissement ? */
async function estParentDe(etablissementId: string, parentId: string, eleveId: string) {
  const lien = await prisma.lienParentEleve.findFirst({
    where: { parentId, eleveId, parent: { etablissementId }, eleve: { etablissementId } },
    select: { id: true },
  });
  return Boolean(lien);
}

/** Absences d'un enfant ; null si cet élève n'est pas lié à ce parent. */
export async function listerAbsencesDeLEnfant(etablissementId: string, parentId: string, eleveId: string) {
  if (!(await estParentDe(etablissementId, parentId, eleveId))) return null;
  return listerAbsencesDeLEleve(etablissementId, eleveId);
}

// ───────────────────────────────────────────────
//  Remarques de l'appel : punitions, exclusions, dispenses, observations, encouragements
// ───────────────────────────────────────────────

const DETAIL_REMARQUE = {
  id: true,
  type: true,
  texte: true,
  appel: {
    select: {
      date: true,
      heure: true,
      matiere: { select: { nom: true, nomAr: true } },
    },
  },
} as const;

/** Remarques notées pour l'élève lui-même aux appels. */
export function listerRemarquesDeLEleve(etablissementId: string, eleveId: string) {
  return prisma.remarqueAppel.findMany({
    where: { etablissementId, eleveId },
    orderBy: [...PLUS_RECENTES_D_ABORD, { type: "asc" }],
    take: LIMITE_SUIVI,
    select: DETAIL_REMARQUE,
  });
}

/** Remarques d'un enfant ; null si cet élève n'est pas lié à ce parent. */
export async function listerRemarquesDeLEnfant(etablissementId: string, parentId: string, eleveId: string) {
  if (!(await estParentDe(etablissementId, parentId, eleveId))) return null;
  return listerRemarquesDeLEleve(etablissementId, eleveId);
}

export type FiltreRemarques = { type?: TypeRemarque; classeId?: string };

/** Remarques de l'établissement, les plus récentes d'abord (200 au plus), pour la vie scolaire et la direction. */
export function listerRemarques(etablissementId: string, { type, classeId }: FiltreRemarques = {}) {
  return prisma.remarqueAppel.findMany({
    where: { etablissementId, type, appel: classeId ? { classeId } : undefined },
    orderBy: [...PLUS_RECENTES_D_ABORD, { eleve: { nom: "asc" } }],
    take: LIMITE_SUIVI,
    select: {
      ...DETAIL_REMARQUE,
      eleve: { select: NOM_ELEVE },
      appel: { select: { ...DETAIL_REMARQUE.appel.select, classe: { select: { id: true, nom: true } } } },
    },
  });
}

/** Types de remarque dont les parents sont prévenus, réglés par la direction. */
export async function remarquesNotifieesDe(etablissementId: string): Promise<TypeRemarque[]> {
  const etablissement = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { remarquesNotifiees: true } });
  return etablissement?.remarquesNotifiees ?? [];
}

/** Règle les types de remarque dont les parents sont prévenus (direction). */
export async function definirRemarquesNotifiees(etablissementId: string, types: TypeRemarque[]) {
  await prisma.etablissement.update({ where: { id: etablissementId }, data: { remarquesNotifiees: types } });
}
