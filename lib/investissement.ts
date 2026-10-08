import "server-only";
import type { Trimestre } from "@prisma/client";
import { prisma } from "./prisma";
import { listerElevesAvecSuiviClasse } from "./suivi-oral";
import { lireTravail } from "./comptes-rendus";
import {
  COMPOSANTES,
  SEUIL_DEPOT_CORRECT,
  bornesTrimestre,
  jourParis,
  noteSuggeree,
  type Composante,
} from "./investissement-constants";

export type InvestissementEleve = {
  id: string;
  nom: string;
  prenom: string | null;
  depots: number;
  depotsCorrects: number;
  depotsNonNotes: number;
  // Dépôts rendus à plusieurs (comme auteur ou comme coéquipier).
  depotsGroupe: number;
  quizJoues: number;
  // Bonnes réponses / questions sur toutes les parties du trimestre (0..1),
  // null si aucune partie.
  tauxQuiz: number | null;
  exercices: number;
  // Part de `exercices` et de `tempsTotal` reprise d'un dépôt de groupe
  // rendu depuis le compte d'un camarade (voir ci-dessous).
  exercicesGroupe: number;
  tempsTotal: number; // secondes
  tempsGroupe: number; // secondes
  tempsAujourdhui: number; // secondes
  joursActifs: number;
  scores: Record<Composante, number>;
  note20: number;
  noteSuiviOral: number | null;
};

export type InvestissementClasse = {
  eleves: InvestissementEleve[]; // triés du plus investi au moins investi
  totalDepots: number;
  totalDepotsCorrects: number;
  tauxQuizMoyen: number | null;
  tempsMoyenParEleve: number;
  actifsAujourdhui: number;
};

/**
 * Statistiques d'investissement d'une classe sur un trimestre de l'année
 * scolaire en cours : dépôts de comptes-rendus (et part de travail correct,
 * c.-à-d. noté ≥ SEUIL_DEPOT_CORRECT étoiles), quiz, exercices de code
 * sauvegardés et temps passé sur le site. Chaque élève reçoit une note orale
 * suggérée /20 selon `poids` : dépôts, exercices et temps sont comptés
 * relativement au meilleur élève de la classe, les quiz en taux de réussite.
 *
 * Travail en groupe : plusieurs élèves sur un même poste travaillent sous un
 * seul compte, celui qui dépose. Sans correction, ses coéquipiers n'auraient
 * ni exercices ni temps sur le site et seraient mal classés. Un coéquipier
 * reprend donc, pour chaque dépôt de groupe du trimestre :
 *  - les exercices du travail rendu (par cours : le plus grand nombre entre
 *    les siens et ceux du dépôt, jamais la somme — même règle pour l'auteur) ;
 *  - le temps de l'auteur le jour du dépôt, s'il dépasse le sien ce jour-là.
 */
export async function statistiquesInvestissementClasse(
  classeId: string,
  trimestre: Trimestre,
  poids: Record<Composante, number>,
): Promise<InvestissementClasse> {
  const { debut, fin } = bornesTrimestre(trimestre);
  const aujourdhui = jourParis(new Date());
  const periode = { gte: debut, lt: fin };

  const [eleves, suiviOral] = await Promise.all([
    prisma.user.findMany({
      where: { classeId, role: "ELEVE" },
      select: {
        id: true,
        nom: true,
        prenom: true,
        comptesRendus: {
          where: { dateDepot: periode },
          select: { noteEtoiles: true, coursId: true, travail: true, _count: { select: { membres: true } } },
        },
        comptesRendusMembre: {
          where: { compteRendu: { dateDepot: periode } },
          select: {
            etoiles: true,
            compteRendu: {
              select: { noteEtoiles: true, coursId: true, travail: true, dateDepot: true, eleveId: true },
            },
          },
        },
        tentativesQuiz: {
          where: { createdAt: periode },
          select: { quizId: true, bonnesReponses: true, quiz: { select: { _count: { select: { questions: true } } } } },
        },
        progressionsExercices: { where: { dateMaj: periode }, select: { coursId: true } },
        tempsEcran: { where: { jour: periode }, select: { jour: true, secondes: true } },
      },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    }),
    listerElevesAvecSuiviClasse(classeId, trimestre),
  ]);

  const noteOraleParEleve = new Map(suiviOral.map((e) => [e.id, e.note20]));

  // Temps par jour de chaque auteur d'un dépôt de groupe. L'auteur est
  // toujours dans la classe au moment du dépôt ; s'il l'a quittée depuis, son
  // temps n'est simplement pas repris.
  const tempsParEleve = new Map(
    eleves.map((e) => [e.id, new Map(e.tempsEcran.map((t) => [t.jour.getTime(), t.secondes]))]),
  );

  const bruts = eleves.map((e) => {
    const etoiles = [
      ...e.comptesRendus.map((cr) => cr.noteEtoiles),
      ...e.comptesRendusMembre.map((m) => m.etoiles ?? m.compteRendu.noteEtoiles),
    ];
    const questions = e.tentativesQuiz.reduce((acc, t) => acc + t.quiz._count.questions, 0);
    const bonnes = e.tentativesQuiz.reduce((acc, t) => acc + t.bonnesReponses, 0);

    // Exercices par cours : ceux sauvegardés sur le compte, ou ceux du travail
    // rendu s'il y en a plus (réponses rédigées, travail fait sur un autre
    // compte) — pour l'auteur comme pour ses coéquipiers, qui sont ainsi à
    // égalité sur un même dépôt.
    const exercicesParCours = new Map<string, number>();
    for (const p of e.progressionsExercices) {
      exercicesParCours.set(p.coursId, (exercicesParCours.get(p.coursId) ?? 0) + 1);
    }
    const compterRendu = (cr: { coursId: string; travail: string | null }) =>
      exercicesParCours.set(
        cr.coursId,
        Math.max(exercicesParCours.get(cr.coursId) ?? 0, lireTravail(cr.travail).length),
      );
    e.comptesRendus.forEach(compterRendu);
    const somme = (valeurs: Iterable<number>) => [...valeurs].reduce((acc, n) => acc + n, 0);
    const exercicesSansGroupe = somme(exercicesParCours.values());

    const tempsParJour = new Map(tempsParEleve.get(e.id));
    for (const { compteRendu: cr } of e.comptesRendusMembre) {
      compterRendu(cr);

      const jour = jourParis(cr.dateDepot).getTime();
      const tempsAuteur = (cr.eleveId && tempsParEleve.get(cr.eleveId)?.get(jour)) || 0;
      tempsParJour.set(jour, Math.max(tempsParJour.get(jour) ?? 0, tempsAuteur));
    }

    const exercices = somme(exercicesParCours.values());
    const tempsTotal = somme(tempsParJour.values());
    return {
      id: e.id,
      nom: e.nom,
      prenom: e.prenom,
      depots: etoiles.length,
      depotsCorrects: etoiles.filter((n) => n !== null && n >= SEUIL_DEPOT_CORRECT).length,
      depotsNonNotes: etoiles.filter((n) => n === null).length,
      depotsGroupe: e.comptesRendus.filter((cr) => cr._count.membres > 0).length + e.comptesRendusMembre.length,
      quizJoues: new Set(e.tentativesQuiz.map((t) => t.quizId)).size,
      tauxQuiz: questions > 0 ? Math.min(1, bonnes / questions) : null,
      exercices,
      exercicesGroupe: exercices - exercicesSansGroupe,
      tempsTotal,
      tempsGroupe: tempsTotal - e.tempsEcran.reduce((acc, t) => acc + t.secondes, 0),
      tempsAujourdhui: tempsParJour.get(aujourdhui.getTime()) ?? 0,
      joursActifs: [...tempsParJour.values()].filter((secondes) => secondes > 0).length,
    };
  });

  const max = (valeurs: number[]) => Math.max(0, ...valeurs);
  const maxCorrects = max(bruts.map((b) => b.depotsCorrects));
  const maxExercices = max(bruts.map((b) => b.exercices));
  const maxTemps = max(bruts.map((b) => b.tempsTotal));
  const relatif = (valeur: number, plafond: number) => (plafond > 0 ? valeur / plafond : 0);

  const resultats: InvestissementEleve[] = bruts
    .map((b) => {
      const scores: Record<Composante, number> = {
        depots: relatif(b.depotsCorrects, maxCorrects),
        quiz: b.tauxQuiz ?? 0,
        exercices: relatif(b.exercices, maxExercices),
        temps: relatif(b.tempsTotal, maxTemps),
      };
      return {
        ...b,
        scores,
        note20: noteSuggeree(scores, poids),
        noteSuiviOral: noteOraleParEleve.get(b.id) ?? null,
      };
    })
    .sort((a, b) => b.note20 - a.note20 || b.depotsCorrects - a.depotsCorrects || b.tempsTotal - a.tempsTotal);

  const tauxConnus = resultats.map((r) => r.tauxQuiz).filter((t): t is number => t !== null);

  return {
    eleves: resultats,
    totalDepots: resultats.reduce((acc, r) => acc + r.depots, 0),
    totalDepotsCorrects: resultats.reduce((acc, r) => acc + r.depotsCorrects, 0),
    tauxQuizMoyen: tauxConnus.length > 0 ? tauxConnus.reduce((a, b) => a + b, 0) / tauxConnus.length : null,
    tempsMoyenParEleve:
      resultats.length > 0 ? Math.round(resultats.reduce((acc, r) => acc + r.tempsTotal, 0) / resultats.length) : 0,
    actifsAujourdhui: resultats.filter((r) => r.tempsAujourdhui > 0).length,
  };
}

/** Lit les poids depuis l'URL (?depots=40&quiz=30…), bornés à 0..100. */
export function lirePoids(
  params: Partial<Record<string, string | undefined>>,
  defaut: Record<Composante, number>,
): Record<Composante, number> {
  const poids = { ...defaut };
  for (const c of COMPOSANTES) {
    const n = parseInt(params[c] ?? "", 10);
    if (Number.isInteger(n)) poids[c] = Math.min(100, Math.max(0, n));
  }
  return poids;
}

export type ClassementEleve = {
  points: number;
  depots: number;
  rangPoints: number;
  rangDepots: number;
  effectif: number;
};

/**
 * Place d'un élève dans sa classe, depuis le début (jamais remis à zéro) :
 * points cumulés (même calcul que obtenirProgressionEleve : étoiles du suivi
 * + étoiles des comptes-rendus notés) et nombre de dépôts (seul ou en
 * groupe). Rang « sportif » : deux élèves à égalité ont le même rang. Seul
 * le rang de l'élève est renvoyé, jamais les résultats des autres.
 */
export async function obtenirClassementEleve(eleveId: string, classeId: string): Promise<ClassementEleve | null> {
  const eleves = await prisma.user.findMany({
    where: { classeId, role: "ELEVE" },
    select: {
      id: true,
      entreesSuivi: { select: { travailFait: true, assiduite: true, comportement: true } },
      comptesRendus: { select: { id: true, noteEtoiles: true } },
      comptesRendusMembre: { select: { compteRendu: { select: { id: true, noteEtoiles: true } } } },
    },
  });

  const resultats = eleves.map((e) => {
    const depots = new Map<string, number | null>();
    for (const cr of e.comptesRendus) depots.set(cr.id, cr.noteEtoiles);
    for (const m of e.comptesRendusMembre) depots.set(m.compteRendu.id, m.compteRendu.noteEtoiles);
    const points =
      e.entreesSuivi.reduce((acc, s) => acc + s.travailFait + s.assiduite + (s.comportement ?? 0), 0) +
      [...depots.values()].reduce<number>((acc, n) => acc + (n ?? 0), 0);
    return { id: e.id, points, depots: depots.size };
  });

  const moi = resultats.find((r) => r.id === eleveId);
  if (!moi) return null;

  return {
    points: moi.points,
    depots: moi.depots,
    rangPoints: 1 + resultats.filter((r) => r.points > moi.points).length,
    rangDepots: 1 + resultats.filter((r) => r.depots > moi.depots).length,
    effectif: resultats.length,
  };
}
