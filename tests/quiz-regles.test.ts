import { describe, expect, it } from "vitest";
import { LONGUEUR_MAX_CHOIX, LONGUEUR_MAX_CONSIGNE, LONGUEUR_MAX_ENONCE, LONGUEUR_MAX_EXPLICATION, LONGUEUR_MAX_TITRE, corriger, lireQuestion, lireQuiz, meilleurPassage, pourcentage } from "../lib/quiz-regles";

describe("quiz : lecture du formulaire", () => {
  it("un quiz a un titre, et au besoin une consigne", () => {
    expect(lireQuiz({ titre: "  Les   nombres relatifs ", consigne: " Sans calculatrice.\r\nBon courage. " })).toEqual({ quiz: { titre: "Les nombres relatifs", consigne: "Sans calculatrice.\nBon courage." } });
    expect(lireQuiz({ titre: "Titre", consigne: null })).toEqual({ quiz: { titre: "Titre", consigne: "" } });
    expect(lireQuiz({ titre: "   ", consigne: "" })).toEqual({ erreur: "titreObligatoire" });
    expect(lireQuiz({ titre: "a".repeat(LONGUEUR_MAX_TITRE + 1), consigne: "" })).toEqual({ erreur: "titreTropLong" });
    expect(lireQuiz({ titre: "Titre", consigne: "a".repeat(LONGUEUR_MAX_CONSIGNE + 1) })).toEqual({ erreur: "consigneTropLongue" });
    expect(lireQuiz({ titre: 12, consigne: "" })).toEqual({ erreur: "formulaire" });
    expect(lireQuiz({ titre: "Titre", consigne: 12 })).toEqual({ erreur: "formulaire" });
  });

  const question = (plus: Partial<Parameters<typeof lireQuestion>[0]> = {}) => lireQuestion({ enonce: "2 + 2 ?", choix: ["3", "4", "5", ""], bonneReponse: "1", explication: "", ...plus });

  it("une question garde ses réponses remplies et repère la bonne", () => {
    expect(question()).toEqual({ question: { enonce: "2 + 2 ?", choix: ["3", "4", "5"], bonneReponse: 1, explication: "" } });
    // Une case vide avant la bonne réponse : son rang est recalculé parmi les réponses gardées.
    expect(question({ choix: ["", "3", " ", " 4 "], bonneReponse: "3", explication: " Parce que. " })).toEqual({ question: { enonce: "2 + 2 ?", choix: ["3", "4"], bonneReponse: 1, explication: "Parce que." } });
    expect(question({ bonneReponse: 0 })).toMatchObject({ question: { bonneReponse: 0 } });
  });

  it("une question incomplète ou incohérente est refusée", () => {
    expect(question({ enonce: "  " })).toEqual({ erreur: "enonceObligatoire" });
    expect(question({ enonce: "a".repeat(LONGUEUR_MAX_ENONCE + 1) })).toEqual({ erreur: "enonceTropLong" });
    expect(question({ choix: ["4", "", "", ""], bonneReponse: "0" })).toEqual({ erreur: "choixInsuffisants" });
    expect(question({ choix: ["4", "a".repeat(LONGUEUR_MAX_CHOIX + 1)] })).toEqual({ erreur: "choixTropLong" });
    expect(question({ choix: ["4", " 4 ", "5"] })).toEqual({ erreur: "choixEnDouble" });
    expect(question({ bonneReponse: "3" })).toEqual({ erreur: "bonneReponse" }); // case vide
    expect(question({ bonneReponse: null })).toEqual({ erreur: "bonneReponse" });
    expect(question({ bonneReponse: "9" })).toEqual({ erreur: "bonneReponse" });
    expect(question({ bonneReponse: "-1" })).toEqual({ erreur: "bonneReponse" });
    expect(question({ bonneReponse: 1.5 })).toEqual({ erreur: "bonneReponse" });
    expect(question({ explication: "a".repeat(LONGUEUR_MAX_EXPLICATION + 1) })).toEqual({ erreur: "explicationTropLongue" });
    expect(question({ choix: ["1", "2", "3", "4", "5"] })).toEqual({ erreur: "formulaire" });
    expect(question({ choix: ["1", 2] })).toEqual({ erreur: "formulaire" });
    expect(question({ enonce: 4 })).toEqual({ erreur: "formulaire" });
  });
});

describe("quiz : correction", () => {
  const questions = [
    { id: "q1", bonneReponse: 1, choix: ["a", "b", "c"] },
    { id: "q2", bonneReponse: 0, choix: ["a", "b"] },
    { id: "q3", bonneReponse: 2, choix: ["a", "b", "c"] },
  ];

  it("compte les bonnes réponses, question par question", () => {
    expect(corriger(questions, { q1: 1, q2: 1, q3: 2 })).toEqual({
      score: 2,
      total: 3,
      reponses: [
        { questionId: "q1", choix: 1, juste: true },
        { questionId: "q2", choix: 1, juste: false },
        { questionId: "q3", choix: 2, juste: true },
      ],
    });
  });

  it("une réponse absente, hors des choix ou mal formée vaut « sans réponse »", () => {
    const corrige = corriger(questions, { q1: "1", q2: 5, q3: -1, inconnue: 0, __proto__: 0 });
    expect(corrige.score).toBe(0);
    expect(corrige.reponses.map((r) => r.choix)).toEqual([null, null, null]);
    for (const envoi of [null, undefined, "q1", 3, [1, 0, 2]]) expect(corriger(questions, envoi)).toMatchObject({ score: 0, total: 3 });
    // Une clé héritée de l'objet n'est pas une réponse.
    expect(corriger([{ id: "constructor", bonneReponse: 0, choix: ["a", "b"] }], {}).score).toBe(0);
  });

  it("pourcentage et meilleur passage", () => {
    expect(pourcentage(2, 3)).toBe(67);
    expect(pourcentage(0, 0)).toBe(0);
    expect(meilleurPassage([])).toBeNull();
    const passages = [{ score: 2, total: 4, n: 1 }, { score: 3, total: 4, n: 2 }, { score: 3, total: 4, n: 3 }, { score: 4, total: 8, n: 4 }];
    expect(meilleurPassage(passages)?.n).toBe(2); // le plus ancien des meilleurs
    // Le nombre de questions a changé entre deux passages : on compare les parts.
    expect(meilleurPassage([{ score: 3, total: 4 }, { score: 4, total: 5 }])).toEqual({ score: 4, total: 5 });
  });
});
