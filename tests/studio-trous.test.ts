import { describe, expect, it } from "vitest";
import { grade, normaliser, trouJuste } from "../lib/studio/blocs/trous/grade";
import { decouper, masquer, nombreDeTrous, verifier, type PropsTrous } from "../lib/studio/blocs/trous/schema";
import { corriger } from "../lib/studio/blocs/registre";

const trous = (texte: string, majuscules = false, accents = false): PropsTrous => ({ texte, majuscules, accents });

describe("studio : texte à trous", () => {
  it("découpe le texte en morceaux et en trous, avec plusieurs réponses", () => {
    expect(decouper("La capitale est *Tunis|تونس*.")).toEqual([
      { sorte: "texte", texte: "La capitale est " },
      { sorte: "trou", numero: 0, reponses: ["Tunis", "تونس"] },
      { sorte: "texte", texte: "." },
    ]);
    expect(nombreDeTrous("*un* et *deux*, puis * * vide")).toBe(2);
    expect(nombreDeTrous("sans trou")).toBe(0);
    expect(verifier(trous("sans trou"))).toBe("aucunTrou");
    expect(verifier(trous("avec *trou*"))).toBeNull();
  });

  it("un point par trou juste", () => {
    const p = trous("*Tunis* est la capitale, *Sfax* la deuxième ville.");
    expect(grade(p, { trous: ["Tunis", "Sfax"] })).toEqual({ points: 2, sur: 2 });
    expect(grade(p, { trous: ["Tunis", "Sousse"] })).toEqual({ points: 1, sur: 2 });
    expect(grade(p, { trous: [] })).toEqual({ points: 0, sur: 2 });
    expect(grade(trous("rien"), { trous: [] })).toBeNull();
  });

  it("tolérances : majuscules et accents ignorés par défaut, respectés sur demande", () => {
    const souple = trous("Un *élève*");
    expect(trouJuste(souple, ["élève"], "  ELEVE ")).toBe(true);
    expect(trouJuste(souple, ["élève"], "eleve")).toBe(true);
    const majuscules = trous("La ville de *Tunis*", true, false);
    expect(trouJuste(majuscules, ["Tunis"], "tunis")).toBe(false);
    expect(trouJuste(majuscules, ["Tunis"], "Tunis")).toBe(true);
    const accents = trous("Un *élève*", false, true);
    expect(trouJuste(accents, ["élève"], "eleve")).toBe(false);
    expect(trouJuste(accents, ["élève"], "ÉLÈVE")).toBe(true);
    expect(trouJuste(souple, ["élève"], "")).toBe(false);
  });

  it("arabe : voyelles, formes de l'alif et tatweel tolérés sans l'option accents", () => {
    const p = trous("*مَدْرَسَة*");
    expect(trouJuste(p, ["مَدْرَسَة"], "مدرسة")).toBe(true);
    expect(trouJuste(p, ["أحمد"], "احمد")).toBe(true);
    expect(trouJuste(p, ["مستشفى"], "مستشفي")).toBe(true);
    expect(trouJuste(p, ["كتاب"], "كتـــاب")).toBe(true);
    expect(trouJuste(trous("*x*", false, true), ["مَدْرَسَة"], "مدرسة")).toBe(false);
    expect(normaliser("l’école", { majuscules: true, accents: true })).toBe("l'école");
  });

  it("plusieurs réponses acceptées, et réponse mal formée refusée par le registre", () => {
    const bloc = { id: "t1", type: "trous", version: 1, props: trous("La capitale est *Tunis|تونس*.") };
    expect(corriger(bloc, { trous: ["تونس"] })).toEqual({ points: 1, sur: 1 });
    expect(corriger(bloc, { trous: ["tunis"] })).toEqual({ points: 1, sur: 1 });
    expect(corriger(bloc, { trous: "Tunis" })).toBeNull();
  });

  it("pour l'élève : les trous restent, sans leurs réponses", () => {
    const m = masquer(trous("La capitale est *Tunis|تونس*, au *nord*."));
    expect(m.texte).not.toContain("Tunis");
    expect(m.texte).not.toContain("nord");
    expect(nombreDeTrous(m.texte)).toBe(2);
  });
});
