import "server-only";
import { prisma } from "./prisma";
import { periodeDeLaDate, type ErreurNotes, type LigneNote } from "./notes-regles";

// Notes : l'enseignant crée des évaluations et saisit les notes ; l'élève et
// ses parents les consultent. Aucune moyenne n'est calculée (voir
// lib/notes-regles.ts).
//
// Mêmes règles que lib/absences.ts, vérifiées par tests/notes-acces.test.ts :
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant n'atteint que les évaluations des classes et des
//    matières qu'il enseigne, un élève que ses propres notes, un parent que
//    celles des élèves qui lui sont liés.
// Hors périmètre, la réponse est « introuvable » ou null.

export type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; erreur: ErreurNotes };

const reussi = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });
const OK = reussi(undefined);
const echec = (erreur: ErreurNotes): { ok: false; erreur: ErreurNotes } => ({ ok: false, erreur });

const NOM_ELEVE = { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
const NOMS = { nom: true, nomAr: true } as const;
const PERIODE = { id: true, nom: true, nomAr: true, ordre: true, dateDebut: true, dateFin: true, cloturee: true } as const;

// ───────────────────────────────────────────────
//  Enseignant
// ───────────────────────────────────────────────

/**
 * Évaluations d'une classe, limitées aux matières que l'enseignant y porte.
 * Null s'il n'enseigne pas dans cette classe.
 */
export async function listerEvaluationsDeLEnseignant(etablissementId: string, enseignantId: string, classeId: string) {
  const classe = await prisma.classe.findFirst({
    where: { id: classeId, etablissementId, enseignements: { some: { enseignantId } } },
    select: {
      id: true,
      nom: true,
      anneeScolaire: { select: { dateDebut: true, dateFin: true, periodes: { orderBy: { ordre: "asc" }, select: PERIODE } } },
      enseignements: {
        where: { enseignantId },
        orderBy: { matiere: { nom: "asc" } },
        select: { matiere: { select: { id: true, ...NOMS } } },
      },
      _count: { select: { eleves: { where: { role: "ELEVE", statut: "ACTIF" } } } },
    },
  });
  if (!classe) return null;

  const matieres = classe.enseignements.map((e) => e.matiere);
  const evaluations = await prisma.evaluation.findMany({
    where: { etablissementId, classeId: classe.id, matiereId: { in: matieres.map((m) => m.id) } },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      titre: true,
      date: true,
      bareme: true,
      matiere: { select: { id: true, ...NOMS } },
      periode: { select: PERIODE },
      type: { select: { id: true, ...NOMS } },
      _count: { select: { notes: true } },
    },
  });
  return { classe, matieres, periodes: classe.anneeScolaire.periodes, evaluations, nbEleves: classe._count.eleves };
}

/**
 * Évaluation que l'enseignant a le droit de modifier : elle appartient à une
 * classe et à une matière qu'il enseigne. Null sinon.
 */
async function evaluationDeLEnseignant(etablissementId: string, enseignantId: string, evaluationId: string) {
  const evaluation = await prisma.evaluation.findFirst({
    where: { id: evaluationId, etablissementId },
    select: {
      id: true,
      classeId: true,
      matiereId: true,
      titre: true,
      date: true,
      bareme: true,
      matiere: { select: NOMS },
      periode: { select: PERIODE },
      classe: { select: { id: true, nom: true, anneeScolaire: { select: { periodes: { select: PERIODE } } } } },
    },
  });
  if (!evaluation) return null;
  const enseignement = await prisma.enseignement.findFirst({
    where: { classeId: evaluation.classeId, matiereId: evaluation.matiereId, enseignantId },
    select: { id: true },
  });
  return enseignement ? evaluation : null;
}

export type EvaluationSaisie = { titre: string; date: Date; bareme: number; typeId?: string | null };

/** Le type de devoir doit être l'un de ceux de l'établissement. */
async function typeValide(etablissementId: string, typeId: string | null): Promise<boolean> {
  if (!typeId) return true;
  return !!(await prisma.typeEvaluation.findFirst({ where: { id: typeId, etablissementId }, select: { id: true } }));
}

/** Crée une évaluation ; son trimestre est celui de sa date. */
export async function creerEvaluation(
  etablissementId: string,
  enseignantId: string,
  { classeId, matiereId, titre, date, bareme, typeId = null }: EvaluationSaisie & { classeId: string; matiereId: string }
): Promise<Resultat<{ id: string }>> {
  // L'enseignement prouve à la fois la classe, la matière et le droit d'écrire.
  const enseignement = await prisma.enseignement.findFirst({
    where: { classeId, matiereId, enseignantId, classe: { etablissementId } },
    select: { classe: { select: { anneeScolaire: { select: { periodes: { select: PERIODE } } } } } },
  });
  if (!enseignement) return echec("introuvable");
  if (!(await typeValide(etablissementId, typeId))) return echec("introuvable");

  const periode = periodeDeLaDate(date, enseignement.classe.anneeScolaire.periodes);
  if (!periode) return echec("dateHorsPeriode");
  if (periode.cloturee) return echec("periodeCloturee");

  const evaluation = await prisma.evaluation.create({
    data: { etablissementId, classeId, matiereId, periodeId: periode.id, enseignantId, titre, date, bareme, typeId },
    select: { id: true },
  });
  return reussi(evaluation);
}

/** Corrige le titre, la date ou le barème. Le barème ne descend pas sous une note déjà saisie. */
export async function modifierEvaluation(
  etablissementId: string,
  enseignantId: string,
  evaluationId: string,
  { titre, date, bareme, typeId = null }: EvaluationSaisie
): Promise<Resultat> {
  const evaluation = await evaluationDeLEnseignant(etablissementId, enseignantId, evaluationId);
  if (!evaluation) return echec("introuvable");
  if (!(await typeValide(etablissementId, typeId))) return echec("introuvable");
  if (evaluation.periode.cloturee) return echec("periodeCloturee");

  const periode = periodeDeLaDate(date, evaluation.classe.anneeScolaire.periodes);
  if (!periode) return echec("dateHorsPeriode");
  if (periode.cloturee) return echec("periodeCloturee");

  const plusHaute = await prisma.note.aggregate({ where: { evaluationId: evaluation.id }, _max: { valeur: true } });
  if ((plusHaute._max.valeur ?? 0) > bareme) return echec("noteAuDessusDuBareme");

  await prisma.evaluation.update({ where: { id: evaluation.id }, data: { titre, date, bareme, typeId, periodeId: periode.id } });
  return OK;
}

/** Supprime l'évaluation et ses notes. */
export async function supprimerEvaluation(etablissementId: string, enseignantId: string, evaluationId: string): Promise<Resultat> {
  const evaluation = await evaluationDeLEnseignant(etablissementId, enseignantId, evaluationId);
  if (!evaluation) return echec("introuvable");
  if (evaluation.periode.cloturee) return echec("periodeCloturee");

  await prisma.evaluation.delete({ where: { id: evaluation.id } });
  return OK;
}

/** Feuille de notes : l'évaluation, les élèves de la classe et ce qui est déjà saisi. */
export async function lireFeuilleDeNotes(etablissementId: string, enseignantId: string, evaluationId: string) {
  const evaluation = await evaluationDeLEnseignant(etablissementId, enseignantId, evaluationId);
  if (!evaluation) return null;

  const [eleves, notes] = await Promise.all([
    prisma.user.findMany({
      where: { classeId: evaluation.classeId, etablissementId, role: "ELEVE", statut: "ACTIF" },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      select: NOM_ELEVE,
    }),
    prisma.note.findMany({ where: { evaluationId: evaluation.id }, select: { eleveId: true, valeur: true, absent: true } }),
  ]);
  return { evaluation, eleves, notes };
}

/** Barème d'une évaluation de l'enseignant, pour lire le formulaire ; null hors périmètre. */
export async function baremeDeLEvaluation(etablissementId: string, enseignantId: string, evaluationId: string) {
  return (await evaluationDeLEnseignant(etablissementId, enseignantId, evaluationId))?.bareme ?? null;
}

export type NotesEnregistrees = {
  matiereId: string;
  titre: string;
  /** Élèves qui reçoivent une note pour la première fois : eux et leurs parents sont à prévenir. */
  nouveaux: string[];
};

/**
 * Enregistre la feuille de notes : chaque élève de `lignes` est noté ou
 * absent, chaque élève de `vides` perd sa note. Un élève absent de la feuille
 * (compte suspendu, par exemple) garde ce qu'il avait.
 */
export async function enregistrerNotes(
  etablissementId: string,
  enseignantId: string,
  evaluationId: string,
  lignes: LigneNote[],
  vides: string[] = []
): Promise<Resultat<NotesEnregistrees>> {
  const evaluation = await evaluationDeLEnseignant(etablissementId, enseignantId, evaluationId);
  if (!evaluation) return echec("introuvable");
  if (evaluation.periode.cloturee) return echec("periodeCloturee");
  if (lignes.some((l) => l.valeur !== null && (l.valeur < 0 || l.valeur > evaluation.bareme))) return echec("noteAuDessusDuBareme");

  const ids = lignes.map((l) => l.eleveId);
  const elevesDeLaClasse = await prisma.user.count({
    where: { id: { in: ids }, classeId: evaluation.classeId, etablissementId, role: "ELEVE" },
  });
  if (elevesDeLaClasse !== new Set(ids).size || elevesDeLaClasse !== ids.length) return echec("eleveHorsClasse");

  const nouveaux = await prisma.$transaction(async (tx) => {
    const dejaNotes = new Set(
      (await tx.note.findMany({ where: { evaluationId: evaluation.id, valeur: { not: null } }, select: { eleveId: true } })).map((n) => n.eleveId)
    );
    await tx.note.deleteMany({ where: { evaluationId: evaluation.id, eleveId: { in: vides.filter((id) => !ids.includes(id)) } } });
    for (const l of lignes) {
      const donnees = { valeur: l.valeur, absent: l.absent };
      await tx.note.upsert({
        where: { evaluationId_eleveId: { evaluationId: evaluation.id, eleveId: l.eleveId } },
        update: donnees,
        create: { etablissementId, evaluationId: evaluation.id, eleveId: l.eleveId, ...donnees },
      });
    }
    return lignes.filter((l) => l.valeur !== null && !dejaNotes.has(l.eleveId)).map((l) => l.eleveId);
  });
  return reussi({ matiereId: evaluation.matiereId, titre: evaluation.titre, nouveaux });
}

/** Comptes à prévenir d'une nouvelle note : l'élève et ses parents actifs, avec leur langue. */
export async function destinatairesDesNotes(etablissementId: string, eleveIds: string[]) {
  if (eleveIds.length === 0) return [];
  const [eleves, liens] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: eleveIds }, etablissementId, role: "ELEVE", statut: "ACTIF" },
      select: { id: true, langue: true },
    }),
    prisma.lienParentEleve.findMany({
      where: { eleveId: { in: eleveIds }, eleve: { etablissementId }, parent: { etablissementId, role: "PARENT", statut: "ACTIF" } },
      select: { eleveId: true, parent: { select: { id: true, langue: true } }, eleve: { select: NOM_ELEVE } },
    }),
  ]);
  return [
    ...eleves.map((e) => ({ id: e.id, langue: e.langue, enfant: null })),
    ...liens.map((l) => ({ id: l.parent.id, langue: l.parent.langue, enfant: l.eleve })),
  ];
}

// ───────────────────────────────────────────────
//  Élève et parent : consultation
// ───────────────────────────────────────────────

/** Notes de l'élève lui-même, les plus récentes d'abord. */
export function listerNotesDeLEleve(etablissementId: string, eleveId: string) {
  return prisma.note.findMany({
    where: { etablissementId, eleveId },
    orderBy: [{ evaluation: { date: "desc" } }, { evaluation: { createdAt: "desc" } }],
    select: {
      id: true,
      valeur: true,
      absent: true,
      evaluation: {
        select: {
          titre: true,
          date: true,
          bareme: true,
          matiere: { select: { id: true, ...NOMS } },
          periode: { select: { id: true, nom: true, nomAr: true, ordre: true } },
        },
      },
    },
  });
}

/** Notes d'un enfant ; null si cet élève n'est pas lié à ce parent. */
export async function listerNotesDeLEnfant(etablissementId: string, parentId: string, eleveId: string) {
  const lien = await prisma.lienParentEleve.findFirst({
    where: { parentId, eleveId, parent: { etablissementId }, eleve: { etablissementId } },
    select: { id: true },
  });
  if (!lien) return null;
  return listerNotesDeLEleve(etablissementId, eleveId);
}

// ───────────────────────────────────────────────
//  Direction : consultation
// ───────────────────────────────────────────────

/** Évaluations d'une classe de l'établissement, toutes matières, avec leurs notes. Null si la classe n'est pas à lui. */
export async function listerNotesDeLaClasse(etablissementId: string, classeId: string) {
  const classe = await prisma.classe.findFirst({ where: { id: classeId, etablissementId }, select: { id: true, nom: true } });
  if (!classe) return null;

  const evaluations = await prisma.evaluation.findMany({
    where: { etablissementId, classeId: classe.id },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      titre: true,
      date: true,
      bareme: true,
      matiere: { select: NOMS },
      periode: { select: { nom: true, nomAr: true } },
      enseignant: { select: { nom: true, prenom: true, nomAr: true, prenomAr: true } },
      notes: {
        orderBy: [{ eleve: { nom: "asc" } }, { eleve: { prenom: "asc" } }],
        select: { id: true, valeur: true, absent: true, eleve: { select: NOM_ELEVE } },
      },
    },
  });
  return { classe, evaluations };
}
