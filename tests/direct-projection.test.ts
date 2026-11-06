import { describe, expect, it } from "vitest";
import { estQuestionEnDirect, lireMessage, messageDeLEleve, messageDuProf, resultatsQuestion, TAILLE_MAX_MESSAGE } from "../lib/direct-projection";
import { pourEleve } from "../lib/studio/blocs/registre";
import type { BlocCours } from "../lib/studio/types";

const qcm: BlocCours = { id: "q1", type: "qcm", version: 1, props: { question: "2/3 = ?", choix: [{ id: "a", texte: "4/6", correct: true }, { id: "b", texte: "3/4", correct: false }, { id: "c", texte: "2/6", correct: false }], melanger: false, explication: "×2" } };
const vf: BlocCours = { id: "v1", type: "vrai-faux", version: 1, props: { affirmation: "1/2 = 2/4", vrai: true, justification: false, explication: "" } };

describe("classe virtuelle : projection d'un cours du studio", () => {
  it("la version élèves envoyée dans la salle ne contient ni bonne réponse ni explication", () => {
    const [q, v] = pourEleve([qcm, vf]);
    expect((q.props.choix as { correct: boolean }[]).every((c) => !c.correct)).toBe(true);
    expect(q.props.explication).toBe("");
    expect(JSON.stringify(q)).not.toContain('"correct":true');
    expect(v.props.explication).toBe("");
  });

  it("les messages mal formés, d'un autre type ou trop longs sont ignorés", () => {
    expect(lireMessage(messageDuProf, JSON.stringify({ t: "etat", bloc: 2, question: { blocId: "q1", ouverte: true } }))).toMatchObject({ t: "etat", bloc: 2 });
    expect(lireMessage(messageDuProf, "{pas du json")).toBeNull();
    expect(lireMessage(messageDuProf, JSON.stringify({ t: "pirate" }))).toBeNull();
    expect(lireMessage(messageDuProf, JSON.stringify({ t: "etat", bloc: -1, question: null }))).toBeNull();
    expect(lireMessage(messageDeLEleve, JSON.stringify({ t: "reponse", blocId: "q1", reponse: { choisis: ["a"] } }))).toMatchObject({ blocId: "q1" });
    expect(lireMessage(messageDeLEleve, "x".repeat(TAILLE_MAX_MESSAGE + 1))).toBeNull();
  });

  it("résultats d'un QCM : réponses reçues, justes, et une barre par choix", () => {
    const r = resultatsQuestion(qcm, { e1: { choisis: ["a"] }, e2: { choisis: ["a"] }, e3: { choisis: ["b"] }, e4: { pasUneReponse: true } });
    expect(r.recues).toBe(3);
    expect(r.justes).toBe(2);
    expect(r.choix.map((c) => [c.id, c.n, c.correct])).toEqual([["a", 2, true], ["b", 1, false], ["c", 0, false]]);
  });

  it("résultats d'un vrai / faux", () => {
    const r = resultatsQuestion(vf, { e1: { valeur: true, justification: "" }, e2: { valeur: false, justification: "" } });
    expect(r).toMatchObject({ recues: 2, justes: 1 });
    expect(r.choix).toEqual([{ id: "vrai", texte: "vrai", correct: true, n: 1 }, { id: "faux", texte: "faux", correct: false, n: 1 }]);
  });

  it("seuls le QCM et le vrai / faux se lancent en question", () => {
    expect(estQuestionEnDirect(qcm)).toBe(true);
    expect(estQuestionEnDirect({ id: "t", type: "texte", version: 1, props: {} })).toBe(false);
  });
});
