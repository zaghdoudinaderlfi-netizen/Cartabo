import { describe, expect, it } from "vitest";
import { initiales } from "../lib/initiales";

describe("monogramme : initiales", () => {
  it("prend les deux premiers mots, sans les petits mots de liaison", () => {
    expect(initiales("Collège et lycée Les Jasmins")).toBe("CL");
    expect(initiales("École Démo Cartabo")).toBe("ÉD");
    expect(initiales("Leïla Ben Salah")).toBe("LB");
  });

  it("un mot seul donne ses deux premières lettres, un nom vide un point d'interrogation", () => {
    expect(initiales("Cartabo")).toBe("CA");
    expect(initiales("  ")).toBe("?");
    expect(initiales("El")).toBe("EL");
  });
});
