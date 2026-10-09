import { describe, expect, it } from "vitest";
import { classer, mentionPour, moyenneDeLaMatiere, moyenneGenerale, nettoyerNom, parserPoids, parserSeuil } from "../lib/bulletins-regles";

describe("bulletins : règles de calcul", () => {
  it("la moyenne d'une matière ramène chaque note sur 20 et pondère par le type", () => {
    // 15/20 (poids 1) et 8/10, soit 16/20 (poids 1) : 15,5.
    expect(moyenneDeLaMatiere([{ valeur: 15, bareme: 20, poids: 1 }, { valeur: 8, bareme: 10, poids: 1 }])).toBe(15.5);
    // Contrôle 10/20 (poids 1) et synthèse 16/20 (poids 2) : (10 + 32) / 3 = 14.
    expect(moyenneDeLaMatiere([{ valeur: 10, bareme: 20, poids: 1 }, { valeur: 16, bareme: 20, poids: 2 }])).toBe(14);
    expect(moyenneDeLaMatiere([{ valeur: 13, bareme: 20, poids: 3 }])).toBe(13);
    // Arrondi au centième : (10 + 11 + 11) / 3 = 10,666…
    expect(moyenneDeLaMatiere([10, 11, 11].map((valeur) => ({ valeur, bareme: 20, poids: 1 })))).toBe(10.67);
    expect(moyenneDeLaMatiere([])).toBeNull();
  });

  it("la moyenne générale pondère par les coefficients et ignore les matières sans note", () => {
    // Maths 14 (coef 4), arabe 10 (coef 2) : (56 + 20) / 6 = 12,67.
    expect(moyenneGenerale([{ moyenne: 14, coefficient: 4 }, { moyenne: 10, coefficient: 2 }])).toBe(12.67);
    expect(moyenneGenerale([{ moyenne: 14, coefficient: 4 }, { moyenne: null, coefficient: 10 }])).toBe(14);
    expect(moyenneGenerale([{ moyenne: null, coefficient: 4 }])).toBeNull();
    expect(moyenneGenerale([])).toBeNull();
  });

  it("le rang départage, les ex æquo partagent le rang, un élève sans moyenne n'est pas classé", () => {
    const rangs = classer([
      { eleveId: "a", moyenne: 12 },
      { eleveId: "b", moyenne: 16 },
      { eleveId: "c", moyenne: 12 },
      { eleveId: "d", moyenne: 9.5 },
      { eleveId: "e", moyenne: null },
    ]);
    expect(Object.fromEntries(rangs)).toEqual({ b: 1, a: 2, c: 2, d: 4 });
  });

  it("la mention est celle du seuil le plus haut atteint", () => {
    const mentions = [{ seuil: 10, nom: "Passable" }, { seuil: 16, nom: "Très bien" }, { seuil: 12, nom: "Assez bien" }];
    expect(mentionPour(16, mentions)?.nom).toBe("Très bien");
    expect(mentionPour(15.99, mentions)?.nom).toBe("Assez bien");
    expect(mentionPour(10, mentions)?.nom).toBe("Passable");
    expect(mentionPour(9.99, mentions)).toBeNull();
    expect(mentionPour(null, mentions)).toBeNull();
    expect(mentionPour(14, [])).toBeNull();
  });

  it("les réglages saisis sont contrôlés", () => {
    expect(parserPoids("2")).toBe(2);
    expect(parserPoids("0,5")).toBe(0.5);
    for (const invalide of ["0", "0,1", "21", "deux", "", null]) expect(parserPoids(invalide)).toBeNull();
    expect(parserSeuil("0")).toBe(0);
    expect(parserSeuil("12,5")).toBe(12.5);
    for (const invalide of ["20,5", "-1", "abc", ""]) expect(parserSeuil(invalide)).toBeNull();
    expect(nettoyerNom("  Devoir   de synthèse ")).toEqual({ nom: "Devoir de synthèse" });
    expect(nettoyerNom(" ")).toEqual({ erreur: "nomObligatoire" });
    expect(nettoyerNom("x".repeat(61))).toEqual({ erreur: "nomTropLong" });
  });
});
