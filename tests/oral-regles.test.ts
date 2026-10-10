import { describe, expect, it } from "vitest";
import { criteresEnregistres, lireCommentaire, lireGrille, lireNiveaux, memesCriteres, noteDeLaGrille } from "../lib/oral-regles";

describe("suivi de l'oral : règles", () => {
  const compteur = () => {
    let n = 0;
    return () => `neuf-${++n}`;
  };
  const ligne = (nom: unknown, poids: unknown = "", id: unknown = "") => ({ id, nom, poids });

  it("une grille a un titre et au moins un critère ; un critère garde son identifiant, un poids vide vaut 1", () => {
    expect(lireGrille({ titre: "  Exposé   oral ", consigne: " Cinq minutes.\r\nSans notes. ", criteres: [ligne(" Contenu ", "3", "c-1"), ligne(""), ligne("Voix"), ligne("Regard", "2", "c-1")] }, compteur())).toEqual({
      grille: { titre: "Exposé oral", consigne: "Cinq minutes.\nSans notes.", criteres: [{ id: "c-1", nom: "Contenu", poids: 3 }, { id: "neuf-1", nom: "Voix", poids: 1 }, { id: "neuf-2", nom: "Regard", poids: 2 }] },
    });
    const refus = (champs: Parameters<typeof lireGrille>[0]) => lireGrille(champs, compteur());
    expect(refus({ titre: " ", consigne: "", criteres: [ligne("A")] })).toEqual({ erreur: "titreObligatoire" });
    expect(refus({ titre: "a".repeat(121), consigne: "", criteres: [ligne("A")] })).toEqual({ erreur: "titreTropLong" });
    expect(refus({ titre: "T", consigne: "a".repeat(1001), criteres: [ligne("A")] })).toEqual({ erreur: "consigneTropLongue" });
    expect(refus({ titre: "T", consigne: "", criteres: [ligne(""), ligne("  ")] })).toEqual({ erreur: "critereManquant" });
    expect(refus({ titre: "T", consigne: "", criteres: [ligne("a".repeat(121))] })).toEqual({ erreur: "critereTropLong" });
    for (const poids of ["0", "11", "1.5", "deux", "-1"]) expect(refus({ titre: "T", consigne: "", criteres: [ligne("A", poids)] })).toEqual({ erreur: "poidsInvalide" });
    expect(refus({ titre: "T", consigne: "", criteres: Array.from({ length: 9 }, (_, i) => ligne(`C${i}`)) })).toEqual({ erreur: "formulaire" });
    expect(refus({ titre: 3, consigne: "", criteres: [ligne("A")] })).toEqual({ erreur: "formulaire" });
    expect(refus({ titre: "T", consigne: "", criteres: [ligne(null)] })).toEqual({ erreur: "formulaire" });
    // Un identifiant qui n'en a pas la forme est remplacé.
    expect(refus({ titre: "T", consigne: "", criteres: [ligne("A", "", "<script>")] })).toMatchObject({ grille: { criteres: [{ id: "neuf-1" }] } });
  });

  const criteres = [{ id: "a", nom: "Contenu", poids: 3 }, { id: "b", nom: "Voix", poids: 1 }];

  it("les niveaux ne sont gardés que pour les critères de la grille, de 0 à 4", () => {
    expect(lireNiveaux(criteres, { a: "4", b: 2, intrus: "3" })).toEqual({ a: 4, b: 2 });
    expect(lireNiveaux(criteres, { a: "5", b: "-1" })).toEqual({});
    expect(lireNiveaux(criteres, { a: "2.5", b: "trois" })).toEqual({});
    expect(lireNiveaux(criteres, { a: "0" })).toEqual({ a: 0 });
  });

  it("la note sur 20 pèse chaque critère par son coefficient ; pas de note tant que la grille est incomplète", () => {
    expect(noteDeLaGrille(criteres, { a: 4, b: 4 })).toBe(20);
    expect(noteDeLaGrille(criteres, { a: 0, b: 0 })).toBe(0);
    expect(noteDeLaGrille(criteres, { a: 4, b: 0 })).toBe(15); // 3 des 4 parts
    expect(noteDeLaGrille(criteres, { a: 2, b: 3 })).toBe(11.25); // (3 × 0,5 + 1 × 0,75) ÷ 4 × 20
    expect(noteDeLaGrille([{ id: "x", nom: "X", poids: 1 }, { id: "y", nom: "Y", poids: 1 }, { id: "z", nom: "Z", poids: 1 }], { x: 3, y: 3, z: 2 })).toBe(13.33);
    expect(noteDeLaGrille(criteres, { a: 4 })).toBeNull();
    expect(noteDeLaGrille([], {})).toBeNull();
  });

  it("les critères enregistrés sont relus prudemment, et comparés un à un", () => {
    expect(criteresEnregistres([{ id: "a", nom: "Contenu", poids: 3 }, { id: "b", nom: "Voix" }, "x", null, { id: 1, nom: "N", poids: 1 }, { id: "c", nom: "C", poids: 0 }])).toEqual([{ id: "a", nom: "Contenu", poids: 3 }]);
    expect(criteresEnregistres("rien")).toEqual([]);
    expect(memesCriteres(criteres, criteres.map((c) => ({ ...c })))).toBe(true);
    expect(memesCriteres(criteres, [...criteres].reverse())).toBe(false);
    expect(memesCriteres(criteres, [{ ...criteres[0], poids: 2 }, criteres[1]])).toBe(false);
    expect(memesCriteres(criteres, [{ ...criteres[0], nom: "Fond" }, criteres[1]])).toBe(false);
    expect(memesCriteres(criteres, [criteres[0]])).toBe(false);
  });

  it("le commentaire est facultatif et borné", () => {
    expect(lireCommentaire(" Bravo.\r\nContinue. ")).toEqual({ commentaire: "Bravo.\nContinue." });
    expect(lireCommentaire(null)).toEqual({ commentaire: "" });
    expect(lireCommentaire("a".repeat(1001))).toEqual({ erreur: "commentaireTropLong" });
    expect(lireCommentaire(3)).toEqual({ erreur: "formulaire" });
  });
});
