import "server-only";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { suiviParEleve } from "./suivi-classe-regles";

// Suivi d'une classe par l'enseignant d'une matière (formule « gestion +
// outils avancés »). Mêmes règles que les outils eux-mêmes :
//  - isolement : tout est lu dans l'établissement de l'appelant ;
//  - périmètre : l'enseignant ne voit que les classes où il enseigne cette
//    matière, et seulement ses propres leçons publiées, quiz, documents,
//    casiers et cours en direct ; seuls les élèves actifs de la classe figurent.

/** Nombre de cours en direct récents comptés pour la présence. */
export const DIRECTS_SUIVIS = 20;

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;

/**
 * Suivi de la classe demandée (ou de la première classe de l'enseignant dans
 * cette matière). Null hors formule, ou s'il n'enseigne pas cette matière.
 */
export async function lireSuiviDeLaClasse(etablissementId: string, enseignantId: string, matiereId: string, classeDemandee?: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: { id: true, matiere: MATIERE, classe: { select: { id: true, nom: true } } },
  });
  if (enseignements.length === 0) return null;
  const enseignement = enseignements.find((e) => e.classe.id === classeDemandee) ?? enseignements[0];
  const classeId = enseignement.classe.id;
  const proposeA = { etablissementId, enseignantId, matiereId, classes: { some: { classeId } } };

  const [eleves, lecons, quiz, fiches, casiers, directs] = await Promise.all([
    prisma.user.findMany({
      where: { etablissementId, classeId, role: "ELEVE", statut: "ACTIF" },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      select: { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true },
    }),
    prisma.lecon.findMany({ where: { etablissementId, publiee: true, chapitre: proposeA }, select: { id: true } }),
    prisma.quiz.findMany({ where: { ...proposeA, publie: true }, select: { id: true } }),
    prisma.fiche.findMany({ where: { ...proposeA, publie: true }, select: { id: true } }),
    prisma.casier.findMany({ where: proposeA, select: { id: true, pourLe: true } }),
    prisma.coursEnDirect.findMany({ where: { etablissementId, enseignementId: enseignement.id }, orderBy: { ouvertLe: "desc" }, take: DIRECTS_SUIVIS, select: { id: true } }),
  ]);
  const eleveIds = eleves.map((e) => e.id);

  const [lectures, tentatives, rendus, depots, presences] = await Promise.all([
    prisma.lectureLecon.findMany({ where: { etablissementId, leconId: { in: lecons.map((l) => l.id) }, eleveId: { in: eleveIds } }, select: { leconId: true, eleveId: true } }),
    prisma.tentativeQuiz.findMany({ where: { etablissementId, quizId: { in: quiz.map((q) => q.id) }, eleveId: { in: eleveIds } }, select: { quizId: true, eleveId: true, score: true, total: true } }),
    prisma.reponseFiche.findMany({ where: { etablissementId, ficheId: { in: fiches.map((f) => f.id) }, eleveId: { in: eleveIds } }, select: { ficheId: true, eleveId: true, rendueLe: true } }),
    prisma.depotCasier.findMany({ where: { etablissementId, casierId: { in: casiers.map((c) => c.id) }, eleveId: { in: eleveIds } }, select: { casierId: true, eleveId: true, deposeLe: true } }),
    prisma.presenceCours.findMany({ where: { coursId: { in: directs.map((d) => d.id) }, eleveId: { in: eleveIds } }, select: { coursId: true, eleveId: true } }),
  ]);
  // Questions lancées en direct dans ces cours : réponses justes / reçues, par élève.
  const reponsesDirect = await prisma.reponseDirect.findMany({ where: { etablissementId, coursEnDirectId: { in: directs.map((d) => d.id) }, eleveId: { in: eleveIds } }, select: { eleveId: true, juste: true } });
  const questionsDirect = new Map<string, { justes: number; total: number }>();
  for (const r of reponsesDirect) {
    const q = questionsDirect.get(r.eleveId) ?? { justes: 0, total: 0 };
    q.total++;
    if (r.juste) q.justes++;
    questionsDirect.set(r.eleveId, q);
  }

  const suivi = suiviParEleve(eleveIds, { lecons, quiz, fiches, casiers, directs }, { lectures, tentatives, rendus, depots, presences });
  return {
    matiere: enseignement.matiere,
    classes: enseignements.map((e) => e.classe),
    classe: enseignement.classe,
    totaux: { lecons: lecons.length, quiz: quiz.length, fiches: fiches.length, casiers: casiers.length, directs: directs.length },
    eleves: eleves.map((e) => ({ ...e, suivi: suivi.get(e.id)!, questionsDirect: questionsDirect.get(e.id) ?? null })),
  };
}
