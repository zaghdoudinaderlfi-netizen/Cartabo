import { describe, expect, it } from "vitest";
import { filtreDEnvoi, ligneDeJournal, nettoyer, pageSansParametres, schemaErreurClient } from "../lib/erreurs-client";

describe("remontée des erreurs du navigateur", () => {
  it("ne garde ni email, ni jeton, ni paramètres d'adresse", () => {
    expect(nettoyer("échec pour lina@ecole.tn avec eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4eHh4eHh4eHgifQ.c2lnbmF0dXJlLXRyZXMtbG9uZ3Vl", 500)).toBe("échec pour [email] avec [jeton]");
    expect(pageSansParametres("/eleve/direct/abc?jeton=secret#x")).toBe("/eleve/direct/abc");
    const l = ligneDeJournal({ type: "page", message: "mot ".repeat(225), page: "/a?b=c" }, { role: "ELEVE", etablissementId: "e1" });
    expect(l.message).toHaveLength(500);
    expect(l).toMatchObject({ quoi: "erreur-client", page: "/a", role: "ELEVE", etablissement: "e1" });
    expect(ligneDeJournal({ type: "globale", message: "m", page: "/" }, null).role).toBe("visiteur");
  });

  it("refuse un signalement mal formé ou trop long", () => {
    expect(schemaErreurClient.safeParse({ type: "page", message: "m", page: "/" }).success).toBe(true);
    expect(schemaErreurClient.safeParse({ type: "autre", message: "m", page: "/" }).success).toBe(false);
    expect(schemaErreurClient.safeParse({ type: "page", message: "m".repeat(2001), page: "/" }).success).toBe(false);
  });

  it("une même erreur n'est envoyée qu'une fois, et au plus 5 par page", () => {
    const ok = filtreDEnvoi();
    expect(ok({ message: "a", page: "/" })).toBe(true);
    expect(ok({ message: "a", page: "/" })).toBe(false);
    for (const m of ["b", "c", "d", "e"]) expect(ok({ message: m, page: "/" })).toBe(true);
    expect(ok({ message: "f", page: "/" })).toBe(false);
  });
});
