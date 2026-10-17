import { describe, expect, it } from "vitest";
import { grade } from "../lib/studio/blocs/qcm/grade";
import { defaut, masquer, schema, verifier, type PropsQcm } from "../lib/studio/blocs/qcm/schema";
import { corriger } from "../lib/studio/blocs/registre";
import { melanger } from "../lib/studio/blocs/hasard";

const qcm = (bonnes: string[]): PropsQcm => ({
  question: "Quel protocole sert au web ?",
  choix: ["a", "b", "c", "d"].map((id) => ({ id, texte: `Réponse ${id}`, correct: bonnes.includes(id) })),
  melanger: false,
  explication: "HTTP transporte les pages web.",
});

describe("studio : QCM", () => {
  it("une seule bonne réponse : 1 si c'est elle, 0 sinon", () => {
    const p = qcm(["b"]);
    expect(grade(p, { choisis: ["b"] })).toEqual({ points: 1, sur: 1 });
    expect(grade(p, { choisis: ["a"] })).toEqual({ points: 0, sur: 1 });
    expect(grade(p, { choisis: [] })).toEqual({ points: 0, sur: 1 });
    expect(grade(p, { choisis: ["a", "b"] })).toEqual({ points: 0, sur: 1 });
  });

  it("plusieurs bonnes réponses : tout ou rien, quel que soit l'ordre", () => {
    const p = qcm(["a", "c"]);
    expect(grade(p, { choisis: ["c", "a"] })).toEqual({ points: 1, sur: 1 });
    expect(grade(p, { choisis: ["a"] })).toEqual({ points: 0, sur: 1 });
    expect(grade(p, { choisis: ["a", "c", "d"] })).toEqual({ points: 0, sur: 1 });
    // Doublons et choix inconnus ne trompent pas la correction.
    expect(grade(p, { choisis: ["a", "a", "c", "zz"] })).toEqual({ points: 1, sur: 1 });
  });

  it("par le registre : une réponse mal formée n'est pas corrigée", () => {
    const bloc = { id: "q1", type: "qcm", version: 1, props: qcm(["b"]) };
    expect(corriger(bloc, { choisis: ["b"] })).toEqual({ points: 1, sur: 1 });
    expect(corriger(bloc, { choisis: "b" })).toBeNull();
    expect(corriger(bloc, null)).toBeNull();
  });

  it("schéma : au moins deux choix, identifiants uniques ; publication : question, choix remplis, une bonne réponse", () => {
    expect(schema.safeParse(defaut()).success).toBe(true);
    expect(schema.safeParse({ ...qcm(["a"]), choix: [{ id: "a", texte: "x", correct: true }] }).success).toBe(false);
    expect(schema.safeParse({ ...qcm(["a"]), choix: [{ id: "a", texte: "x", correct: true }, { id: "a", texte: "y", correct: false }] }).success).toBe(false);
    expect(verifier(qcm(["a"]))).toBeNull();
    expect(verifier({ ...qcm(["a"]), question: " " })).toBe("question");
    expect(verifier(qcm([]))).toBe("aucuneBonne");
    expect(verifier(defaut())).toBe("question");
  });

  it("pour l'élève : aucune bonne réponse ni explication, mais il sait s'il peut en cocher plusieurs", () => {
    const m = masquer(qcm(["a", "c"]));
    expect(m.choix.every((c) => !c.correct)).toBe(true);
    expect(m.explication).toBe("");
    expect(m.multiple).toBe(true);
    expect(masquer(qcm(["a"])).multiple).toBe(false);
  });

  it("mélange stable : même graine, même ordre ; tous les choix restent", () => {
    const liste = ["a", "b", "c", "d", "e", "f"];
    expect(melanger(liste, "eleve1:q1")).toEqual(melanger(liste, "eleve1:q1"));
    expect([...melanger(liste, "eleve2:q1")].sort()).toEqual(liste);
    const ordres = new Set(["x1", "x2", "x3", "x4", "x5"].map((g) => melanger(liste, g).join("")));
    expect(ordres.size).toBeGreaterThan(1);
  });
});
