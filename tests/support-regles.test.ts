import { describe, expect, it } from "vitest";
import { estJetonVisiteur, lireMessageSupport, lireMessageVisiteur } from "@/lib/support-regles";

describe("support", () => {
  it("refuse un message vide ou trop long", () => {
    expect(lireMessageSupport("   ")).toEqual({ erreur: "texteVide" });
    expect(lireMessageSupport("x".repeat(2001))).toEqual({ erreur: "tropLong" });
    expect(lireMessageSupport("  Bonjour  ")).toEqual({ texte: "Bonjour" });
  });
  it("exige du visiteur un nom et un moyen de le joindre", () => {
    expect(lireMessageVisiteur({ nom: "", contact: "a@b.tn", texte: "Bonjour" })).toEqual({ erreur: "contactObligatoire" });
    expect(lireMessageVisiteur({ nom: "Sami", contact: "plus tard", texte: "Bonjour" })).toEqual({ erreur: "contactObligatoire" });
    expect(lireMessageVisiteur({ nom: "Sami", contact: "a@b.tn", texte: "Bonjour" })).toEqual({ nom: "Sami", contact: "a@b.tn", texte: "Bonjour" });
    expect(lireMessageVisiteur({ nom: "Sami", contact: "+216 20 123 456", texte: "Bonjour" })).toEqual({ nom: "Sami", contact: "+216 20 123 456", texte: "Bonjour" });
  });
  it("ne reconnaît comme jeton de visiteur que 32 octets en hexadécimal", () => {
    expect(estJetonVisiteur("a1".repeat(32))).toBe(true);
    expect(estJetonVisiteur("a1".repeat(31))).toBe(false);
    expect(estJetonVisiteur("A1".repeat(32))).toBe(false);
    expect(estJetonVisiteur(undefined)).toBe(false);
  });
});
