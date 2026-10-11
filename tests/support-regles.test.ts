import { describe, expect, it } from "vitest";
import { lireMessageSupport, lireMessageVisiteur } from "@/lib/support-regles";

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
});
