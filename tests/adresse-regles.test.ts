import { describe, expect, it } from "vitest";
import { lireAdresse, normaliserAdresse } from "../lib/adresse-regles";

describe("adresse de la page de connexion d'un établissement", () => {
  it("se normalise : minuscules, sans accent, tirets", () => {
    expect(normaliserAdresse("  Lycée Les Jasmins — Sousse ")).toBe("lycee-les-jasmins-sousse");
    expect(normaliserAdresse("École_Privée 2")).toBe("ecole-privee-2");
  });
  it("vide : pas de page propre", () => {
    expect(lireAdresse("")).toEqual({ ok: true, adresse: null });
    expect(lireAdresse(undefined)).toEqual({ ok: true, adresse: null });
  });
  it("accepte une adresse lisible, refuse les trop courtes, trop longues ou réservées", () => {
    expect(lireAdresse("Les Jasmins")).toEqual({ ok: true, adresse: "les-jasmins" });
    expect(lireAdresse("ab")).toEqual({ ok: false, erreur: "adresseInvalide" });
    expect(lireAdresse("a".repeat(41))).toEqual({ ok: false, erreur: "adresseInvalide" });
    expect(lireAdresse("مدرسة")).toEqual({ ok: false, erreur: "adresseInvalide" });
    expect(lireAdresse("Connexion")).toEqual({ ok: false, erreur: "adresseReservee" });
  });
});
