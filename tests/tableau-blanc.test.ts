import { describe, expect, it } from "vitest";
import { appliquer, estForme, largeur, lireMessageTableau, messagePermis, tableauVide, type Trait } from "../lib/tableau-blanc";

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
    expect(e).toMatchObject({ pages: [[tr("z")]], page: 0, fond: "blanc", stylo: null, postitsOuverts: false });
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

describe("tableau blanc : stylo donné, post-it, images", () => {
  const eleve = { prof: false, identite: "eleve-e1" };
  const autre = { prof: false, identite: "eleve-e2" };
  const postit = (id: string, par: string) => ({ id, x: 100, y: 100, texte: "réponse", couleur: "#fde68a" as const, auteur: "Lina", par });

  it("un élève ne dessine que si le prof lui a donné le stylo, et seulement ses propres traits", () => {
    let e = tableauVide();
    const sien = { ...tr("t1"), par: "eleve-e1" };
    expect(messagePermis({ t: "trait", page: 0, trait: sien }, eleve, e)).toBe(false);
    e = appliquer(e, { t: "stylo", identite: "eleve-e1" });
    expect(messagePermis({ t: "trait", page: 0, trait: sien }, eleve, e)).toBe(true);
    expect(messagePermis({ t: "trait", page: 0, trait: { ...tr("t2"), par: "eleve-e2" } }, eleve, e)).toBe(false); // se faire passer pour un autre
    expect(messagePermis({ t: "trait", page: 0, trait: sien }, autre, e)).toBe(false); // pas le stylo
    e = appliquer(e, { t: "trait", page: 0, trait: sien });
    e = appliquer(e, { t: "trait", page: 0, trait: tr("prof") });
    expect(messagePermis({ t: "retirer", page: 0, id: "t1" }, eleve, e)).toBe(true);
    expect(messagePermis({ t: "retirer", page: 0, id: "prof" }, eleve, e)).toBe(false); // pas les traits du prof
    expect(messagePermis({ t: "effacer", page: 0 }, eleve, e)).toBe(false);
    expect(messagePermis({ t: "stylo", identite: "eleve-e2" }, eleve, e)).toBe(false);
    expect(messagePermis({ t: "image", page: 0, image: null }, eleve, e)).toBe(false);
  });

  it("post-it : seulement quand le prof les ouvre, chacun les siens, sans toucher à ceux des autres", () => {
    let e = tableauVide();
    expect(messagePermis({ t: "postit", page: 0, postit: postit("p1", "eleve-e1") }, eleve, e)).toBe(false);
    e = appliquer(e, { t: "postits", ouverts: true });
    expect(messagePermis({ t: "postit", page: 0, postit: postit("p1", "eleve-e1") }, eleve, e)).toBe(true);
    expect(messagePermis({ t: "postit", page: 0, postit: postit("p1", "eleve-e2") }, eleve, e)).toBe(false);
    e = appliquer(e, { t: "postit", page: 0, postit: postit("p1", "eleve-e1") });
    expect(messagePermis({ t: "postit", page: 0, postit: { ...postit("p1", "eleve-e1"), x: 900 } }, eleve, e)).toBe(false); // déplacer : le prof seul
    expect(messagePermis({ t: "retirerPostit", page: 0, id: "p1" }, eleve, e)).toBe(false);
    e = appliquer(e, { t: "postit", page: 0, postit: { ...postit("p1", "eleve-e1"), x: 900 } });
    expect(e.notes[0][0].x).toBe(900);
    e = appliquer(e, { t: "retirerPostit", page: 0, id: "p1" });
    expect(e.notes[0]).toEqual([]);
  });

  it("une image se pose sur une page (data URL d'image seulement) ; « tout » transmet stylo, post-it et images", () => {
    expect(lireMessageTableau(JSON.stringify({ t: "image", page: 1, image: "data:image/jpeg;base64,QUJD" }))).not.toBeNull();
    expect(lireMessageTableau(JSON.stringify({ t: "image", page: 0, image: "https://pirate.example/x.jpg" }))).toBeNull();
    expect(lireMessageTableau(JSON.stringify({ t: "image", page: 0, image: "data:text/html;base64,QUJD" }))).toBeNull();
    let e = appliquer(tableauVide(), { t: "image", page: 2, image: "data:image/png;base64,QUJD" });
    expect(e.images).toEqual([null, null, "data:image/png;base64,QUJD"]);
    expect(e.pages).toHaveLength(3);
    e = appliquer(e, { t: "tout", ouvert: true, page: 0, fond: "blanc", pages: [[], []], notes: [[postit("p", "eleve-e1")]], images: [null, "data:image/png;base64,QUJD"], stylo: "eleve-e1", postitsOuverts: true });
    expect(e).toMatchObject({ stylo: "eleve-e1", postitsOuverts: true, images: [null, "data:image/png;base64,QUJD"] });
    expect(e.notes).toHaveLength(2);
    // Ancien format (sans post-it ni images) : toujours lu.
    expect(appliquer(tableauVide(), { t: "tout", ouvert: true, page: 0, fond: "blanc", pages: [[]] })).toMatchObject({ notes: [[]], images: [null], stylo: null });
  });

  it("les formes ont leur outil ; une forme se trace entre deux points", () => {
    expect(estForme("fleche")).toBe(true);
    expect(estForme("stylo")).toBe(false);
    expect(lireMessageTableau(JSON.stringify({ t: "trait", page: 0, trait: { ...tr("f"), outil: "cercle", points: [[0, 0, 0], [5000, 5000, 0]] } }))).not.toBeNull();
  });
});
