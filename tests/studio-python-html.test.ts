import { describe, expect, it } from "vitest";
import { grade as gradePython } from "../lib/studio/blocs/python/grade";
import { normaliserSortie, programmeAssertion, type PropsPython } from "../lib/studio/blocs/python/schema";
import { grade as gradeHtml } from "../lib/studio/blocs/html/grade";
import { lireMessage } from "../lib/studio/blocs/html/schema";
import { corriger, validerContenu } from "../lib/studio/blocs/registre";
import { cheminDuCours, lireMedia } from "../lib/studio/medias";

const py: PropsPython = { consigne: "", code: "", tests: ["t1", "t2", "t3", "t4"].map((id) => ({ id, sorte: "sortie" as const, entree: "", attendu: "" })), dureeMax: 5, turtle: false };

describe("studio : bloc Python", () => {
  it("note : le dernier passage des tests, à condition qu'il porte sur tous les tests", () => {
    expect(gradePython(py, { code: "", tests: { reussis: 3, total: 4 } })).toEqual({ points: 3, sur: 4 });
    expect(gradePython(py, { code: "", tests: null })).toEqual({ points: 0, sur: 4 });
    expect(gradePython(py, { code: "", tests: { reussis: 2, total: 2 } })).toEqual({ points: 0, sur: 4 });
    expect(gradePython({ ...py, tests: [] }, { code: "", tests: null })).toBeNull();
    expect(corriger({ id: "p", type: "python", version: 1, props: py }, { code: "x", tests: { reussis: 99, total: 4 } })).toBeNull();
  });
  it("sorties comparées sans espaces ni lignes vides de fin ; assertion ajoutée après le code", () => {
    expect(normaliserSortie("16  \r\n\n")).toBe("16");
    expect(normaliserSortie("a\nb ")).toBe(normaliserSortie("a\r\nb"));
    expect(programmeAssertion("def f():\n    return 1", "f() == 1")).toContain("if not (f() == 1):");
    expect(validerContenu([{ id: "p", type: "python", version: 1, props: { ...py, dureeMax: 999 } }]).ok).toBe(false);
  });
});

describe("studio : bloc HTML interactif", () => {
  it("seuls les messages « score » et « hauteur » bien formés sont lus", () => {
    expect(lireMessage({ type: "cartabo-score", score: 3, total: 4 })).toEqual({ sorte: "score", score: 3, total: 4 });
    expect(lireMessage({ type: "cartabo-score", score: 9, total: 4 })).toEqual({ sorte: "score", score: 4, total: 4 });
    expect(lireMessage({ type: "cartabo-score", score: "3", total: 4 })).toBeNull();
    expect(lireMessage({ type: "cartabo-score", score: 1, total: 0 })).toBeNull();
    expect(lireMessage({ type: "cartabo-hauteur", hauteur: 99999 })).toEqual({ sorte: "hauteur", hauteur: 5000 });
    expect(lireMessage({ type: "autre" })).toBeNull();
    expect(lireMessage("texte")).toBeNull();
  });
  it("note seulement si la page est notée ; fichier .html de 2 Mo au plus", () => {
    const props = { chemin: "", titre: "", hauteur: 600, note: true };
    expect(gradeHtml(props, { score: 3, total: 4 })).toEqual({ points: 3, sur: 4 });
    expect(gradeHtml({ ...props, note: false }, { score: 3, total: 4 })).toBeNull();
    expect(lireMedia("html", "page.html", 1000)).toMatchObject({ ok: true, type: "text/html" });
    expect(lireMedia("html", "page.html", 3 * 1024 * 1024)).toEqual({ ok: false, erreur: "mediaTaille" });
    expect(lireMedia("html", "page.svg", 10)).toEqual({ ok: false, erreur: "mediaFormat" });
    expect(cheminDuCours("studio/e1/c1/0b8f2d4e-1c3a-4b5d-9e6f-7a8b9c0d1e2f.html", "e1", "c1")).toBe(true);
  });
});
