import { describe, expect, it } from "vitest";
import { appliquer, largeur, lireMessageTableau, tableauVide, type Trait } from "../lib/tableau-blanc";

const tr = (id: string, points: [number, number, number][] = [[10, 10, 50]]): Trait => ({ id, outil: "stylo", couleur: "#1b2a23", epaisseur: 6, points });

describe("tableau blanc", () => {
  it("un trait commence, reçoit ses points, puis sa version complète le remplace", () => {
    let e = appliquer(tableauVide(), { t: "trait", page: 0, trait: tr("a") });
    e = appliquer(e, { t: "points", page: 0, id: "a", points: [[20, 20, 60], [30, 30, 70]] });
    expect(e.pages[0][0].points).toHaveLength(3);
    e = appliquer(e, { t: "trait", page: 0, trait: tr("a", [[1, 1, 0], [2, 2, 0]]) });
    expect(e.pages[0]).toHaveLength(1);
    expect(e.pages[0][0].points).toEqual([[1, 1, 0], [2, 2, 0]]);
  });

  it("annuler, effacer, changer de page et de fond ; « tout » remplace le tableau", () => {
    let e = appliquer(tableauVide(), { t: "trait", page: 0, trait: tr("a") });
    e = appliquer(e, { t: "trait", page: 0, trait: tr("b") });
    e = appliquer(e, { t: "retirer", page: 0, id: "a" });
    expect(e.pages[0].map((x) => x.id)).toEqual(["b"]);
    e = appliquer(e, { t: "page", page: 1, fond: "lignes" });
    expect(e).toMatchObject({ page: 1, fond: "lignes" });
    expect(e.pages).toHaveLength(2);
    e = appliquer(e, { t: "effacer", page: 0 });
    expect(e.pages[0]).toEqual([]);
    e = appliquer(e, { t: "tout", ouvert: true, page: 0, fond: "blanc", pages: [[tr("z")]] });
    expect(e).toEqual({ pages: [[tr("z")]], page: 0, fond: "blanc" });
  });

  it("les messages mal formés sont ignorés (coordonnées hors tableau, couleur invalide, page hors limite)", () => {
    expect(lireMessageTableau(JSON.stringify({ t: "trait", page: 0, trait: tr("a") }))).not.toBeNull();
    expect(lireMessageTableau(JSON.stringify({ t: "trait", page: 0, trait: tr("a", [[20000, 0, 0]]) }))).toBeNull();
    expect(lireMessageTableau(JSON.stringify({ t: "trait", page: 0, trait: { ...tr("a"), couleur: "red;" } }))).toBeNull();
    expect(lireMessageTableau(JSON.stringify({ t: "page", page: 99, fond: "blanc" }))).toBeNull();
    expect(lireMessageTableau("pas du json")).toBeNull();
  });

  it("le stylet module l'épaisseur selon la pression ; surligneur et gomme sont plus larges", () => {
    expect(largeur({ outil: "stylo", epaisseur: 6 }, 100, 1)).toBeGreaterThan(largeur({ outil: "stylo", epaisseur: 6 }, 10, 1));
    expect(largeur({ outil: "stylo", epaisseur: 6 }, 0, 1)).toBe(6);
    expect(largeur({ outil: "surligneur", epaisseur: 6 }, 0, 1)).toBe(18);
    expect(largeur({ outil: "gomme", epaisseur: 6 }, 0, 1)).toBe(24);
  });
});
