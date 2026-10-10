import { describe, expect, it } from "vitest";
import { accesCalculatrice, calculatriceParDefaut, comparerAmenagements, lireTypes } from "../lib/amenagements-regles";

describe("aménagements et outils d'aide", () => {
  it("la calculatrice va d'emblée aux matières scientifiques, pas aux autres", () => {
    for (const code of ["MATHS", "SC_PHYSIQUES", "SVT", "TECHNOLOGIE", " maths "]) expect(calculatriceParDefaut(code)).toBe(true);
    for (const code of ["ARABE", "FRANCAIS", "HIST_GEO", "EPS", "PHILOSOPHIE"]) expect(calculatriceParDefaut(code)).toBe(false);
  });

  it("un élève n'a la calculatrice partout que s'il en a l'aménagement ; un adulte l'a toujours", () => {
    expect(accesCalculatrice("ELEVE", [])).toBe("selonLaPage");
    expect(accesCalculatrice("ELEVE", ["TEMPS_MAJORE"])).toBe("selonLaPage");
    expect(accesCalculatrice("ELEVE", ["TEMPS_MAJORE", "CALCULATRICE"])).toBe("toujours");
    for (const role of ["ENSEIGNANT", "PARENT", "DIRECTION", "VIE_SCOLAIRE", "SUPER_ADMIN"]) expect(accesCalculatrice(role, [])).toBe("toujours");
  });

  it("le formulaire ne retient que des aménagements connus, sans doublon", () => {
    expect(lireTypes(["CALCULATRICE", "TEMPS_MAJORE", "CALCULATRICE"])).toEqual(["CALCULATRICE", "TEMPS_MAJORE"]);
    expect(lireTypes([])).toEqual([]);
    expect(lireTypes(["CALCULATRICE", "TRICHE"])).toBeNull();
    expect(lireTypes([12])).toBeNull();
  });

  it("valider une liste ajoute ce qui manque et retire ce qui n'est plus coché", () => {
    expect(comparerAmenagements(["CALCULATRICE", "ORDINATEUR"], ["ORDINATEUR", "TEMPS_MAJORE"])).toEqual({ aAjouter: ["TEMPS_MAJORE"], aRetirer: ["CALCULATRICE"] });
    expect(comparerAmenagements([], [])).toEqual({ aAjouter: [], aRetirer: [] });
  });
});
