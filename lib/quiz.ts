import "server-only";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { choisirClasses } from "./ressources-regles";
import { voisinAEchanger } from "./cours-regles";
import { QUESTIONS_MAX, QUIZ_MAX, TENTATIVES_MAX, corriger, meilleurPassage, type ErreurQuiz, type QuestionSaisie, type QuizSaisi } from "./quiz-regles";

// Quiz par matière : l'enseignant écrit des questions à choix pour les classes
// où il enseigne la matière ; les élèves de ces classes passent le quiz publié,
// puis révisent ses cartes. Les résultats ne comptent dans aucune moyenne.
//
// Règles vérifiées par tests/quiz-acces.test.ts :
//  - formule : rien n'est lu ni écrit hors de « gestion + outils avancés » ;
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant ne voit et ne modifie que SES quiz, pour une
//    matière et des classes de ses enseignements, et ne lit que les résultats
//    de ses quiz ; un élève ne passe que les quiz PUBLIÉS proposés à sa classe ;
//    un parent ne lit que les résultats des élèves qui lui sont liés ;
//  - les bonnes réponses ne partent vers l'élève qu'avec la correction d'un
//    passage, ou dans les cartes de révision, ouvertes après un premier passage.

type Refus = { ok: false; erreur: ErreurQuiz };
type Resultat = { ok: true } | Refus;
const echec = (erreur: ErreurQuiz): Refus => ({ ok: false, erreur });

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;
const NOM = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
const ORDRE = [{ ordre: "asc" as const }, { createdAt: "asc" as const }];

/** Classes de l'année en cours où l'enseignant porte cette matière. */
function classesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  return prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: { matiere: MATIERE, classe: { select: { id: true, nom: true } } },
  });
}

// ── Enseignant ──────────────────────────────────────────────────────

/** Les quiz de l'enseignant pour une matière, les plus récents d'abord. Null hors formule, ou s'il n'enseigne pas cette matière. */
export async function quizDeLEnseignant(etablissementId: string, enseignantId: string, matiereId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, matiereId);
  if (enseignements.length === 0) return null;
  const quiz = await prisma.quiz.findMany({
    where: { etablissementId, enseignantId, matiereId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      titre: true,
      publie: true,
      classes: { select: { classeId: true } },
      _count: { select: { questions: true } },
      tentatives: { distinct: ["eleveId"], select: { eleveId: true } },
    },
  });
  return {
    matiere: enseignements[0].matiere,
    classes: enseignements.map((e) => e.classe),
    quiz: quiz.map((q) => ({ id: q.id, titre: q.titre, publie: q.publie, classeIds: q.classes.map((c) => c.classeId), questions: q._count.questions, participants: q.tentatives.length })),
  };
}

/** Nombre de quiz de l'enseignant, matière par matière (toutes ses matières de l'année). Vide hors formule. */
export async function matieresAvecQuiz(etablissementId: string, enseignantId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const [enseignements, quiz] = await Promise.all([
    prisma.enseignement.findMany({
      where: { enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } },
      orderBy: { matiere: { nom: "asc" } },
      select: { matiere: MATIERE },
    }),
    prisma.quiz.findMany({ where: { etablissementId, enseignantId }, select: { matiereId: true, publie: true } }),
  ]);
  const matieres = [...new Map(enseignements.map((e) => [e.matiere.id, e.matiere])).values()];
  return matieres.map((matiere) => {
    const siens = quiz.filter((q) => q.matiereId === matiere.id);
    return { matiere, quiz: siens.length, publies: siens.filter((q) => q.publie).length };
  });
}

/** Un quiz de l'enseignant, avec ses questions et leurs réponses, pour le modifier. Null hors formule, ou si ce n'est pas le sien. */
export async function quizAModifier(etablissementId: string, enseignantId: string, quizId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, etablissementId, enseignantId },
    select: {
      id: true,
      titre: true,
      consigne: true,
      publie: true,
      matiere: MATIERE,
      classes: { select: { classeId: true } },
      questions: { orderBy: ORDRE, select: { id: true, enonce: true, choix: true, bonneReponse: true, explication: true } },
      _count: { select: { tentatives: true } },
    },
  });
  if (!quiz) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, quiz.matiere.id);
  const { classes, _count, ...reste } = quiz;
  return { ...reste, classeIds: classes.map((c) => c.classeId), classes: enseignements.map((e) => e.classe), passages: _count.tentatives };
}

/** Ajoute un quiz (en brouillon), ou modifie le titre, la consigne et les classes de celui dont l'identifiant est donné. */
export async function enregistrerQuiz(
  etablissementId: string,
  enseignantId: string,
  saisie: QuizSaisi & { id: string | null; matiereId: string; classeIds: string[] }
): Promise<{ ok: true; quizId: string } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, saisie.matiereId);
  if (enseignements.length === 0) return echec("introuvable");
  const choix = choisirClasses(saisie.classeIds, enseignements.map((e) => e.classe.id));
  if ("erreur" in choix) return echec("classeInconnue");
  const classes = choix.classeIds.map((classeId) => ({ classeId }));
  const donnees = { titre: saisie.titre, consigne: saisie.consigne };

  if (saisie.id) {
    // Son propre quiz, dans cette matière : sinon, comme s'il n'existait pas.
    const existant = await prisma.quiz.findFirst({ where: { id: saisie.id, etablissementId, enseignantId, matiereId: saisie.matiereId }, select: { id: true } });
    if (!existant) return echec("introuvable");
    await prisma.$transaction([
      prisma.quizClasse.deleteMany({ where: { quizId: existant.id } }),
      prisma.quiz.update({ where: { id: existant.id }, data: { ...donnees, classes: { create: classes } } }),
    ]);
    return { ok: true, quizId: existant.id };
  }
  const where = { etablissementId, enseignantId, matiereId: saisie.matiereId };
  if ((await prisma.quiz.count({ where })) >= QUIZ_MAX) return echec("trop");
  const quiz = await prisma.quiz.create({ data: { ...where, ...donnees, classes: { create: classes } }, select: { id: true } });
  return { ok: true, quizId: quiz.id };
}

/** Publie un quiz de l'enseignant (il lui faut au moins une question), ou le repasse en brouillon. */
export async function publierQuiz(etablissementId: string, enseignantId: string, quizId: string, publie: boolean): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const quiz = await prisma.quiz.findFirst({ where: { id: quizId, etablissementId, enseignantId }, select: { id: true, _count: { select: { questions: true } } } });
  if (!quiz) return echec("introuvable");
  if (publie && quiz._count.questions === 0) return echec("sansQuestion");
  await prisma.quiz.update({ where: { id: quiz.id }, data: { publie } });
  return { ok: true };
}

/** Supprime un quiz de l'enseignant, avec ses questions et les passages des élèves. */
export async function supprimerQuiz(etablissementId: string, enseignantId: string, quizId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { count } = await prisma.quiz.deleteMany({ where: { id: quizId, etablissementId, enseignantId } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

/** Ajoute une question à un quiz de l'enseignant, ou modifie celle dont l'identifiant est donné. */
export async function enregistrerQuestion(etablissementId: string, enseignantId: string, saisie: QuestionSaisie & { id: string | null; quizId: string }): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const donnees = { enonce: saisie.enonce, choix: saisie.choix, bonneReponse: saisie.bonneReponse, explication: saisie.explication };
  const sonQuiz = { id: saisie.quizId, etablissementId, enseignantId };
  if (saisie.id) {
    const { count } = await prisma.questionQuiz.updateMany({ where: { id: saisie.id, quiz: sonQuiz }, data: donnees });
    return count === 1 ? { ok: true } : echec("introuvable");
  }
  const quiz = await prisma.quiz.findFirst({ where: sonQuiz, select: { id: true } });
  if (!quiz) return echec("introuvable");
  if ((await prisma.questionQuiz.count({ where: { quizId: quiz.id } })) >= QUESTIONS_MAX) return echec("trop");
  const derniere = await prisma.questionQuiz.findFirst({ where: { quizId: quiz.id }, orderBy: { ordre: "desc" }, select: { ordre: true } });
  await prisma.questionQuiz.create({ data: { quizId: quiz.id, ...donnees, ordre: derniere ? derniere.ordre + 1 : 0 } });
  return { ok: true };
}

/** Retire une question d'un quiz de l'enseignant. Un quiz resté sans question repasse en brouillon. */
export async function supprimerQuestion(etablissementId: string, enseignantId: string, questionId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const question = await prisma.questionQuiz.findFirst({ where: { id: questionId, quiz: { etablissementId, enseignantId } }, select: { id: true, quizId: true } });
  if (!question) return echec("introuvable");
  await prisma.questionQuiz.delete({ where: { id: question.id } });
  if ((await prisma.questionQuiz.count({ where: { quizId: question.quizId } })) === 0) await prisma.quiz.update({ where: { id: question.quizId }, data: { publie: false } });
  return { ok: true };
}

/** Monte ou descend d'un cran une question, dans son quiz. */
export async function deplacerQuestion(etablissementId: string, enseignantId: string, questionId: string, sens: "monter" | "descendre"): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const question = await prisma.questionQuiz.findFirst({ where: { id: questionId, quiz: { etablissementId, enseignantId } }, select: { quizId: true } });
  if (!question) return echec("introuvable");
  const liste = await prisma.questionQuiz.findMany({ where: { quizId: question.quizId }, orderBy: ORDRE, select: { id: true } });
  const echange = voisinAEchanger(liste, questionId, sens);
  if (!echange) return { ok: true }; // déjà au bout
  const [a, b] = echange;
  // Toute la liste est renumérotée : deux questions ne gardent jamais le même rang.
  const ordre = liste.map((e) => (e.id === a.id ? b.id : e.id === b.id ? a.id : e.id));
  await prisma.$transaction(ordre.map((id, rang) => prisma.questionQuiz.update({ where: { id }, data: { ordre: rang } })));
  return { ok: true };
}

/**
 * Résultats d'un quiz de l'enseignant : classe par classe, chaque élève avec
 * son nombre de passages et son meilleur score ; question par question, la
 * part de bonnes réponses. Null hors formule, ou si ce n'est pas son quiz.
 */
export async function resultatsDuQuiz(etablissementId: string, enseignantId: string, quizId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, etablissementId, enseignantId },
    select: {
      id: true,
      titre: true,
      publie: true,
      matiere: MATIERE,
      classes: { select: { classeId: true } },
      questions: { orderBy: ORDRE, select: { id: true, enonce: true, reponses: { select: { juste: true } } } },
    },
  });
  if (!quiz) return null;
  // Les classes du quiz où il enseigne toujours la matière.
  const proposees = new Set(quiz.classes.map((c) => c.classeId));
  const classes = (await classesDeLaMatiere(etablissementId, enseignantId, quiz.matiere.id)).map((e) => e.classe).filter((c) => proposees.has(c.id));
  const eleves = await prisma.user.findMany({
    where: { etablissementId, role: "ELEVE", statut: "ACTIF", classeId: { in: classes.map((c) => c.id) } },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: { id: true, classeId: true, ...NOM },
  });
  const passages = await prisma.tentativeQuiz.findMany({
    where: { quizId: quiz.id, etablissementId, eleveId: { in: eleves.map((e) => e.id) } },
    orderBy: { createdAt: "asc" },
    select: { eleveId: true, score: true, total: true, createdAt: true },
  });
  return {
    quiz: { id: quiz.id, titre: quiz.titre, publie: quiz.publie, matiere: quiz.matiere },
    classes: classes.map((classe) => ({
      ...classe,
      eleves: eleves
        .filter((e) => e.classeId === classe.id)
        .map(({ classeId: _classeId, ...eleve }) => {
          const siens = passages.filter((p) => p.eleveId === eleve.id);
          const meilleur = meilleurPassage(siens);
          return { eleve, passages: siens.length, meilleur: meilleur && { score: meilleur.score, total: meilleur.total }, dernierLe: siens.at(-1)?.createdAt ?? null };
        }),
    })),
    questions: quiz.questions.map((q) => ({ id: q.id, enonce: q.enonce, reponses: q.reponses.length, justes: q.reponses.filter((r) => r.juste).length })),
  };
}

// ── Élève et parent ─────────────────────────────────────────────────

/**
 * Ce qu'un quiz doit vérifier pour être montré à une classe : publié, avec au
 * moins une question, proposé à la classe par un enseignant toujours actif. Que
 * l'enseignant y enseigne encore la matière est vérifié ensuite (encoreEnseignes).
 */
const pourLaClasse = (etablissementId: string, classeId: string) => ({
  etablissementId,
  publie: true,
  questions: { some: {} },
  classes: { some: { classeId, classe: { etablissementId } } },
  enseignant: { etablissementId, statut: "ACTIF" as const },
});

async function encoreEnseignes(classeId: string) {
  const enseignements = await prisma.enseignement.findMany({ where: { classeId }, select: { enseignantId: true, matiereId: true } });
  return new Set(enseignements.map((e) => `${e.enseignantId}|${e.matiereId}`));
}

/** Quiz publiés pour une classe, rangés par matière, avec les passages de cet élève (nombre et meilleur score). */
async function quizDeLaClasse(etablissementId: string, classeId: string, eleveId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const [quiz, enseignes] = await Promise.all([
    prisma.quiz.findMany({
      where: pourLaClasse(etablissementId, classeId),
      orderBy: [{ matiere: { nom: "asc" } }, { createdAt: "desc" }],
      select: {
        id: true,
        titre: true,
        enseignantId: true,
        matiere: MATIERE,
        enseignant: { select: NOM },
        _count: { select: { questions: true } },
        tentatives: { where: { eleveId, etablissementId }, orderBy: { createdAt: "asc" }, select: { score: true, total: true } },
      },
    }),
    encoreEnseignes(classeId),
  ]);
  return quiz
    .filter((q) => enseignes.has(`${q.enseignantId}|${q.matiere.id}`))
    .map(({ enseignantId: _enseignantId, _count, tentatives, ...q }) => ({ ...q, questions: _count.questions, passages: tentatives.length, meilleur: meilleurPassage(tentatives) }));
}

/** Un quiz que cette classe peut passer, avec ses réponses (à ne jamais renvoyer telles quelles vers l'élève). Null sinon. */
async function quizOuvertALaClasse(etablissementId: string, classeId: string, quizId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const quiz = await prisma.quiz.findFirst({
    where: { id: quizId, ...pourLaClasse(etablissementId, classeId) },
    select: {
      id: true,
      titre: true,
      consigne: true,
      enseignantId: true,
      matiere: MATIERE,
      enseignant: { select: NOM },
      questions: { orderBy: ORDRE, select: { id: true, enonce: true, choix: true, bonneReponse: true, explication: true } },
    },
  });
  if (!quiz || !(await encoreEnseignes(classeId)).has(`${quiz.enseignantId}|${quiz.matiere.id}`)) return null;
  const { enseignantId: _enseignantId, ...reste } = quiz;
  return reste;
}

async function classeDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  return eleve?.classeId ?? null;
}

const passagesDeLEleve = (etablissementId: string, eleveId: string, quizId: string) =>
  prisma.tentativeQuiz.findMany({ where: { etablissementId, eleveId, quizId }, orderBy: { createdAt: "asc" }, select: { score: true, total: true } });

/** Quiz de la classe de l'élève (vide s'il n'a pas de classe). */
export async function quizDeLEleve(etablissementId: string, eleveId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return [];
  return quizDeLaClasse(etablissementId, classeId, eleveId);
}

/** Un quiz à passer : ses questions et leurs choix, SANS les bonnes réponses. Null s'il n'est pas ouvert à la classe de l'élève. */
export async function quizPourLEleve(etablissementId: string, eleveId: string, quizId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  const quiz = classeId ? await quizOuvertALaClasse(etablissementId, classeId, quizId) : null;
  if (!quiz) return null;
  const passages = await passagesDeLEleve(etablissementId, eleveId, quiz.id);
  return {
    ...quiz,
    questions: quiz.questions.map((q) => ({ id: q.id, enonce: q.enonce, choix: q.choix })),
    passages: passages.length,
    meilleur: meilleurPassage(passages),
    restants: Math.max(0, TENTATIVES_MAX - passages.length),
  };
}

export type Correction = { score: number; total: number; enregistre: boolean; questions: { id: string; enonce: string; choix: string[]; choisi: number | null; bonneReponse: number; juste: boolean; explication: string }[] };

/**
 * Corrige les réponses d'un élève à un quiz ouvert à sa classe et rend la
 * correction. Le passage est enregistré, sauf si `enregistrer` est faux
 * (compte de démonstration, en lecture seule).
 */
export async function rendreQuiz(etablissementId: string, eleveId: string, quizId: string, reponses: unknown, enregistrer: boolean): Promise<({ ok: true } & Correction) | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  const quiz = classeId ? await quizOuvertALaClasse(etablissementId, classeId, quizId) : null;
  if (!quiz) return echec("introuvable");
  if (enregistrer && (await prisma.tentativeQuiz.count({ where: { etablissementId, eleveId, quizId: quiz.id } })) >= TENTATIVES_MAX) return echec("tentativesEpuisees");

  const corrige = corriger(quiz.questions, reponses);
  if (enregistrer) {
    await prisma.tentativeQuiz.create({
      data: { etablissementId, quizId: quiz.id, eleveId, score: corrige.score, total: corrige.total, reponses: { create: corrige.reponses.map((r) => ({ questionId: r.questionId, choix: r.choix, juste: r.juste })) } },
    });
  }
  return {
    ok: true,
    score: corrige.score,
    total: corrige.total,
    enregistre: enregistrer,
    questions: quiz.questions.map((q, i) => ({ id: q.id, enonce: q.enonce, choix: q.choix, choisi: corrige.reponses[i].choix, bonneReponse: q.bonneReponse, juste: corrige.reponses[i].juste, explication: q.explication })),
  };
}

/**
 * Cartes de révision d'un quiz : chaque question et sa bonne réponse. Ouvertes
 * à l'élève une fois le quiz passé au moins une fois ; null avant, et si le
 * quiz n'est pas ouvert à sa classe.
 */
export async function cartesPourLEleve(etablissementId: string, eleveId: string, quizId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  const quiz = classeId ? await quizOuvertALaClasse(etablissementId, classeId, quizId) : null;
  if (!quiz || (await passagesDeLEleve(etablissementId, eleveId, quiz.id)).length === 0) return null;
  return { id: quiz.id, titre: quiz.titre, matiere: quiz.matiere, cartes: quiz.questions.map((q) => ({ id: q.id, enonce: q.enonce, reponse: q.choix[q.bonneReponse] ?? "", explication: q.explication })) };
}

/** Quiz des classes des enfants liés à ce parent, enfant par enfant, avec les résultats de chacun. */
export async function quizDesEnfants(etablissementId: string, parentId: string) {
  const liens = await prisma.lienParentEleve.findMany({
    where: { parentId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } },
    orderBy: { eleve: { prenom: "asc" } },
    select: { eleve: { select: { id: true, ...NOM, classeId: true, classe: { select: { nom: true } } } } },
  });
  return Promise.all(liens.map(async ({ eleve }) => ({ eleve, quiz: eleve.classeId ? await quizDeLaClasse(etablissementId, eleve.classeId, eleve.id) : [] })));
}
