import "server-only";
import { prisma } from "./prisma";
import { aujourdHui } from "./absences-regles";
import { colonnesExercice, validerSeance, type ErreurCahier, type Exercice, type Travail } from "./cahier-regles";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { cheminsDeLaSeance } from "./cahier-fichiers";
import { retirerDuStockage } from "./cours-stockage";

// Cahier de textes : l'enseignant note ce qui a été fait à chaque séance et le
// travail donné ; l'élève, ses parents et la direction le consultent.
//
// Mêmes règles que lib/absences.ts, vérifiées par tests/cahier-acces.test.ts :
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant n'écrit que pour les classes et les matières
//    qu'il enseigne, un élève ne lit que le cahier de sa classe, un parent que
//    celui de la classe d'un élève qui lui est lié.
// Hors périmètre, la réponse est « introuvable » ou null.

export type Resultat = { ok: true } | { ok: false; erreur: ErreurCahier };

const OK: Resultat = { ok: true };
const echec = (erreur: ErreurCahier): Resultat => ({ ok: false, erreur });

const LIMITE_SEANCES = 60;

// Exercice joint à un travail, avec son état de publication : un exercice
// repassé en brouillon n'est plus montré aux élèves.
const EXERCICE = {
  lecon: { select: { id: true, titre: true, publiee: true } },
  quiz: { select: { id: true, titre: true, publie: true } },
  fiche: { select: { id: true, titre: true, publie: true } },
} as const;

const DETAIL_SEANCE = {
  id: true,
  date: true,
  contenu: true,
  matiere: { select: { id: true, nom: true, nomAr: true } },
  enseignant: { select: { nom: true, prenom: true, nomAr: true, prenomAr: true } },
  travaux: { orderBy: { pourLe: "asc" }, select: { id: true, pourLe: true, description: true, ...EXERCICE } },
  fichiers: { orderBy: { createdAt: "asc" }, select: { id: true, nom: true, type: true, taille: true } },
} as const;

const DETAIL_TRAVAIL = {
  id: true,
  pourLe: true,
  description: true,
  ...EXERCICE,
  seance: { select: { date: true, matiere: { select: { nom: true, nomAr: true } } } },
} as const;

/** Séances d'une classe (les plus récentes d'abord) et travail encore à faire. */
async function cahierDeLaClasse(etablissementId: string, classeId: string, matiereIds?: string[]) {
  const matiere = matiereIds ? { matiereId: { in: matiereIds } } : {};
  const [seances, travaux] = await Promise.all([
    prisma.seance.findMany({
      where: { etablissementId, classeId, ...matiere },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: LIMITE_SEANCES,
      select: DETAIL_SEANCE,
    }),
    prisma.travailAFaire.findMany({
      where: { etablissementId, pourLe: { gte: aujourdHui() }, seance: { classeId, ...matiere } },
      orderBy: [{ pourLe: "asc" }, { seance: { matiere: { nom: "asc" } } }],
      select: DETAIL_TRAVAIL,
    }),
  ]);
  return { seances, travaux };
}

// ───────────────────────────────────────────────
//  Enseignant
// ───────────────────────────────────────────────

/**
 * Cahier d'une classe, limité aux matières que l'enseignant y porte. Null s'il
 * n'enseigne pas dans cette classe.
 */
export async function lireCahierDeLEnseignant(etablissementId: string, enseignantId: string, classeId: string) {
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
    },
  });
  if (!classe) return null;

  const matieres = classe.enseignements.map((e) => e.matiere);
  const [cahier, exercices] = await Promise.all([
    cahierDeLaClasse(etablissementId, classe.id, matieres.map((m) => m.id)),
    exercicesDeLaClasse(etablissementId, enseignantId, classe.id),
  ]);
  return { classe, matieres, exercices, ...cahier };
}

/**
 * Ce que l'enseignant peut joindre à un travail pour cette classe : ses leçons,
 * quiz et documents interactifs publiés et proposés à la classe. Vide hors
 * formule « gestion + outils avancés ».
 */
async function exercicesDeLaClasse(etablissementId: string, enseignantId: string, classeId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const proposeA = { etablissementId, enseignantId, classes: { some: { classeId } } };
  const [lecons, quiz, fiches] = await Promise.all([
    prisma.lecon.findMany({ where: { etablissementId, publiee: true, chapitre: proposeA }, orderBy: [{ chapitre: { ordre: "asc" } }, { ordre: "asc" }], select: { id: true, titre: true, chapitre: { select: { matiereId: true } } } }),
    prisma.quiz.findMany({ where: { ...proposeA, publie: true }, orderBy: { createdAt: "desc" }, select: { id: true, titre: true, matiereId: true } }),
    prisma.fiche.findMany({ where: { ...proposeA, publie: true }, orderBy: { createdAt: "desc" }, select: { id: true, titre: true, matiereId: true } }),
  ]);
  return [
    ...lecons.map((l) => ({ type: "lecon" as const, id: l.id, titre: l.titre, matiereId: l.chapitre.matiereId })),
    ...quiz.map((q) => ({ type: "quiz" as const, id: q.id, titre: q.titre, matiereId: q.matiereId })),
    ...fiches.map((f) => ({ type: "fiche" as const, id: f.id, titre: f.titre, matiereId: f.matiereId })),
  ];
}

/** L'exercice est-il à cet enseignant, de cette matière, publié et proposé à cette classe ? */
async function exerciceValide(etablissementId: string, enseignantId: string, classeId: string, matiereId: string, { type, id }: Exercice) {
  if (!(await outilsAvancesOuverts(etablissementId))) return false;
  const proposeA = { etablissementId, enseignantId, matiereId, classes: { some: { classeId } } };
  const trouve =
    type === "lecon"
      ? await prisma.lecon.count({ where: { id, etablissementId, publiee: true, chapitre: proposeA } })
      : type === "quiz"
        ? await prisma.quiz.count({ where: { id, ...proposeA, publie: true } })
        : await prisma.fiche.count({ where: { id, ...proposeA, publie: true } });
  return trouve === 1;
}

export type SeanceSaisie = { classeId: string; matiereId: string; date: Date; contenu: string; travail: Travail | null };

/**
 * Crée une séance, ou modifie celle dont l'identifiant est donné. Le travail à
 * faire de la séance est remplacé par celui du formulaire.
 */
export async function enregistrerSeance(
  etablissementId: string,
  enseignantId: string,
  { classeId, matiereId, date, contenu, travail }: SeanceSaisie,
  seanceId: string | null = null
): Promise<Resultat> {
  // L'enseignement prouve à la fois la classe, la matière et le droit d'écrire.
  const enseignement = await prisma.enseignement.findFirst({
    where: { classeId, matiereId, enseignantId, classe: { etablissementId } },
    select: { classe: { select: { anneeScolaire: { select: { dateDebut: true, dateFin: true } } } } },
  });
  if (!enseignement) return echec("introuvable");

  const erreur = validerSeance({ date, contenu, travail }, enseignement.classe.anneeScolaire);
  if (erreur) return echec(erreur);
  if (travail?.exercice && !(await exerciceValide(etablissementId, enseignantId, classeId, matiereId, travail.exercice))) return echec("exerciceIntrouvable");

  const travaux = travail ? [{ etablissementId, description: travail.description, pourLe: travail.pourLe, ...colonnesExercice(travail.exercice) }] : [];
  if (!seanceId) {
    await prisma.seance.create({
      data: { etablissementId, classeId, matiereId, enseignantId, date, contenu, travaux: { create: travaux } },
    });
    return OK;
  }

  // Une séance existante ne change ni de classe ni de matière.
  const existante = await prisma.seance.findFirst({
    where: { id: seanceId, etablissementId, classeId, matiereId },
    select: { id: true },
  });
  if (!existante) return echec("introuvable");

  await prisma.seance.update({
    where: { id: existante.id },
    data: { enseignantId, date, contenu, travaux: { deleteMany: {}, create: travaux } },
  });
  return OK;
}

/** Supprime une séance (et son travail) d'un cours que l'enseignant donne. */
export async function supprimerSeance(etablissementId: string, enseignantId: string, seanceId: string): Promise<Resultat> {
  const seance = await prisma.seance.findFirst({
    where: { id: seanceId, etablissementId },
    select: { id: true, classeId: true, matiereId: true },
  });
  if (!seance) return echec("introuvable");
  const enseignement = await prisma.enseignement.findFirst({
    where: { classeId: seance.classeId, matiereId: seance.matiereId, enseignantId },
    select: { id: true },
  });
  if (!enseignement) return echec("introuvable");

  // Ses pièces jointes quittent aussi le stockage.
  const chemins = await cheminsDeLaSeance(etablissementId, seance.id);
  await prisma.seance.delete({ where: { id: seance.id } });
  await retirerDuStockage(chemins);
  return OK;
}

// ───────────────────────────────────────────────
//  Élève, parent, direction : consultation
// ───────────────────────────────────────────────

/** Cahier de la classe de l'élève ; null s'il n'a pas de classe. */
export async function lireCahierDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({
    where: { id: eleveId, etablissementId, role: "ELEVE" },
    select: { classe: { select: { id: true, nom: true, etablissementId: true } } },
  });
  if (!eleve?.classe || eleve.classe.etablissementId !== etablissementId) return null;
  return { classe: eleve.classe, ...(await cahierDeLaClasse(etablissementId, eleve.classe.id)) };
}

/** Cahier de la classe d'un enfant ; null si cet élève n'est pas lié à ce parent. */
export async function lireCahierDeLEnfant(etablissementId: string, parentId: string, eleveId: string) {
  const lien = await prisma.lienParentEleve.findFirst({
    where: { parentId, eleveId, parent: { etablissementId }, eleve: { etablissementId } },
    select: { id: true },
  });
  if (!lien) return null;
  return lireCahierDeLEleve(etablissementId, eleveId);
}

/** Cahier d'une classe de l'établissement, toutes matières (direction). */
export async function lireCahierDeLaClasse(etablissementId: string, classeId: string) {
  const classe = await prisma.classe.findFirst({ where: { id: classeId, etablissementId }, select: { id: true, nom: true } });
  if (!classe) return null;
  return { classe, ...(await cahierDeLaClasse(etablissementId, classe.id)) };
}
