import { describe, expect, it } from "vitest";
import { choisirClasses, lireRessource } from "../lib/ressources-regles";

describe("ressources par matière : saisie", () => {
  it("nettoie le titre et la description, normalise l'adresse", () => {
    expect(lireRessource({ titre: "  GeoGebra   classique ", description: " Tracer des  courbes ", lien: " https://www.geogebra.org/classic " })).toEqual({
      ressource: { titre: "GeoGebra classique", description: "Tracer des courbes", lien: "https://www.geogebra.org/classic" },
    });
    expect(lireRessource({ titre: "Site", description: "", lien: "https://exemple.org" })).toMatchObject({ ressource: { description: null } });
    expect(lireRessource({ titre: "Site", description: null, lien: "https://exemple.org" })).toMatchObject({ ressource: { description: null } });
  });

  it("refuse un titre vide ou trop long, une description trop longue, une adresse absente ou qui n'est pas en https", () => {
    const base = { titre: "Site", description: "", lien: "https://exemple.org" };
    expect(lireRessource({ ...base, titre: "   " })).toEqual({ erreur: "titreObligatoire" });
    expect(lireRessource({ ...base, titre: "a".repeat(121) })).toEqual({ erreur: "titreTropLong" });
    expect(lireRessource({ ...base, description: "a".repeat(501) })).toEqual({ erreur: "descriptionTropLongue" });
    expect(lireRessource({ ...base, lien: "" })).toEqual({ erreur: "lienObligatoire" });
    for (const lien of ["http://exemple.org", "javascript:alert(1)", "exemple.org", "https://moi:secret@exemple.org"]) {
      expect(lireRessource({ ...base, lien }), lien).toEqual({ erreur: "lienInvalide" });
    }
    expect(lireRessource({ ...base, titre: 12 })).toEqual({ erreur: "formulaire" });
  });
});

describe("ressources par matière : classes visées", () => {
  it("rien de coché : toutes les classes de la matière ; sinon celles cochées, sans doublon", () => {
    expect(choisirClasses([], ["c1", "c2"])).toEqual({ classeIds: ["c1", "c2"] });
    expect(choisirClasses(["c2", "c2"], ["c1", "c2"])).toEqual({ classeIds: ["c2"] });
  });

  it("refuse une classe qui n'est pas une classe de l'enseignant pour cette matière", () => {
    expect(choisirClasses(["c1", "c9"], ["c1", "c2"])).toEqual({ erreur: "classeInconnue" });
  });
});
