// Quiz de DÉMONSTRATION : quelques quiz fictifs, pour que l'entrée « Quiz »
// montre quelque chose aux visiteurs. Utilisé par prisma/seed-demo.ts.
import type { PrismaClient } from "@prisma/client";

/** Une question : son énoncé, ses réponses, le rang de la bonne, son explication. */
type QuestionDemo = { enonce: string; choix: string[]; bonne: number; explication: string };
type QuizDemo = {
  matiere: string;
  /** Rang de l'enseignant : « principal » ou rang parmi les autres enseignants. */
  enseignant: "principal" | number;
  /** Rangs dans la liste des classes. */
  classes: number[];
  titre: string;
  consigne?: string;
  publie?: boolean;
  /** Vrai : les élèves de la première classe l'ont déjà passé (résultats à montrer à l'enseignante). */
  passe?: boolean;
  questions: QuestionDemo[];
};

export const QUIZ_DEMO: QuizDemo[] = [
  {
    matiere: "MATHS",
    enseignant: "principal",
    classes: [0, 1],
    titre: "Les nombres relatifs",
    consigne: "Cinq questions pour vérifier la leçon. Sans calculatrice.",
    passe: true,
    questions: [
      { enonce: "Lequel de ces nombres est négatif ?", choix: ["+4", "−7", "0,5", "12"], bonne: 1, explication: "Un nombre négatif est précédé du signe −." },
      { enonce: "Quelle est la distance à zéro de −5 ?", choix: ["−5", "0", "5", "10"], bonne: 2, explication: "La distance à zéro est le nombre sans son signe." },
      { enonce: "Quel est le plus petit de ces nombres ?", choix: ["−3", "−8", "2", "0"], bonne: 1, explication: "De deux nombres négatifs, le plus petit est celui qui est le plus loin de zéro." },
      { enonce: "Combien font (−6) + (+10) ?", choix: ["−16", "−4", "+4", "+16"], bonne: 2, explication: "Signes contraires : 10 − 6 = 4, et +10 l'emporte." },
      { enonce: "Quel est l'opposé de −9 ?", choix: ["+9", "−9", "0", "1/9"], bonne: 0, explication: "Deux nombres opposés ont la même distance à zéro et des signes contraires." },
    ],
  },
  {
    matiere: "MATHS",
    enseignant: "principal",
    classes: [0, 1],
    titre: "Les triangles",
    publie: false,
    questions: [
      { enonce: "Combien vaut la somme des angles d'un triangle ?", choix: ["90°", "180°", "360°"], bonne: 1, explication: "Dans tout triangle, la somme des trois angles est égale à 180°." },
      { enonce: "Dans un triangle équilatéral, chaque angle mesure…", choix: ["45°", "60°", "90°"], bonne: 1, explication: "180° ÷ 3 = 60°." },
    ],
  },
  {
    matiere: "INFORMATIQUE",
    enseignant: "principal",
    classes: [0],
    titre: "Algorithmes : les bases",
    questions: [
      { enonce: "Qu'est-ce qu'un algorithme ?", choix: ["Un ordinateur très rapide", "Une suite d'instructions dans un ordre précis", "Un langage de programmation"], bonne: 1, explication: "Une recette de cuisine est un algorithme : des étapes, dans l'ordre." },
      { enonce: "Dans Scratch, quel bloc lance le programme ?", choix: ["« répéter 10 fois »", "« avancer de 10 pas »", "« quand le drapeau vert est cliqué »"], bonne: 2, explication: "Les blocs d'événements (jaunes) démarrent un programme." },
      { enonce: "« Répéter 4 fois : avancer de 100 pas, tourner de 90 degrés. » Que dessine le lutin ?", choix: ["Un carré", "Un triangle", "Un cercle"], bonne: 0, explication: "Quatre côtés égaux et quatre angles droits : un carré." },
    ],
  },
  {
    matiere: "ARABE",
    enseignant: 0,
    classes: [0],
    titre: "بنية النص السردي",
    questions: [
      { enonce: "ما هي المرحلة الأولى في النص السردي؟", choix: ["وضع البداية", "سياق التحوّل", "وضع الختام"], bonne: 0, explication: "في وضع البداية تُقدَّم الشخصيات والزمان والمكان." },
      { enonce: "أين نجد العقدة؟", choix: ["في وضع البداية", "في سياق التحوّل", "في وضع الختام"], bonne: 1, explication: "تتوالى الأحداث في سياق التحوّل حتى تبلغ العقدة." },
    ],
  },
];

/**
 * Crée les quiz de démonstration et, pour ceux marqués « passe », un passage
 * par élève de la première classe (le premier de la liste a le meilleur score).
 * Les matières absentes de l'établissement sont ignorées.
 */
export async function creerQuizDemo(
  prisma: PrismaClient,
  cible: { etablissementId: string; enseignantPrincipalId: string; autresEnseignantIds: string[]; matiereId: (code: string) => string | undefined; classeIds: string[]; elevesDeLaPremiereClasse: string[] }
): Promise<number> {
  let crees = 0;
  for (const quiz of QUIZ_DEMO) {
    const matiereId = cible.matiereId(quiz.matiere);
    const enseignantId = quiz.enseignant === "principal" ? cible.enseignantPrincipalId : cible.autresEnseignantIds[quiz.enseignant];
    if (!matiereId || !enseignantId) continue;
    const cree = await prisma.quiz.create({
      data: {
        etablissementId: cible.etablissementId,
        enseignantId,
        matiereId,
        titre: quiz.titre,
        consigne: quiz.consigne ?? "",
        publie: quiz.publie ?? true,
        classes: { create: quiz.classes.map((rang) => ({ classeId: cible.classeIds[rang] })) },
        questions: { create: quiz.questions.map((q, ordre) => ({ enonce: q.enonce, choix: q.choix, bonneReponse: q.bonne, explication: q.explication, ordre })) },
      },
      select: { id: true, questions: { orderBy: { ordre: "asc" }, select: { id: true, bonneReponse: true, choix: true } } },
    });
    crees++;
    if (!quiz.passe) continue;
    for (const [rangEleve, eleveId] of cible.elevesDeLaPremiereClasse.entries()) {
      // Réponses fictives mais stables : chaque élève se trompe à des questions différentes.
      const reponses = cree.questions.map((q, rang) => {
        const juste = (rangEleve * 2 + rang) % 5 !== 4 && (rangEleve === 0 || (rangEleve + rang) % 4 !== 3);
        return { questionId: q.id, choix: juste ? q.bonneReponse : (q.bonneReponse + 1) % q.choix.length, juste };
      });
      await prisma.tentativeQuiz.create({
        data: { etablissementId: cible.etablissementId, quizId: cree.id, eleveId, score: reponses.filter((r) => r.juste).length, total: reponses.length, reponses: { create: reponses } },
      });
    }
  }
  return crees;
}
