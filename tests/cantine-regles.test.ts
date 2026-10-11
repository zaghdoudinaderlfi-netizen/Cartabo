import { describe, expect, it } from "vitest";
import { joursDeLaSemaine, lireMenu, lundiAffiche, lundiDe, peutEcrireLeMenu } from "@/lib/cantine-regles";

const jour = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("menu de la cantine", () => {
  it("trouve le lundi de la semaine, y compris un dimanche", () => {
    expect(lundiDe(jour("2026-10-14"))).toEqual(jour("2026-10-12"));
    expect(lundiDe(jour("2026-10-12"))).toEqual(jour("2026-10-12"));
    expect(lundiDe(jour("2026-10-18"))).toEqual(jour("2026-10-12"));
  });
  it("montre la semaine en cours, et la suivante le dimanche", () => {
    expect(lundiAffiche(jour("2026-10-10"))).toEqual(jour("2026-10-05"));
    expect(lundiAffiche(jour("2026-10-11"))).toEqual(jour("2026-10-12"));
  });
  it("donne les six jours de classe, du lundi au samedi", () => {
    const jours = joursDeLaSemaine(jour("2026-10-12"));
    expect(jours).toHaveLength(6);
    expect(jours[5]).toEqual(jour("2026-10-17"));
  });
  it("nettoie le menu : une ligne par plat, sans ligne vide", () => {
    expect(lireMenu("  Salade   méchouia \n\n Couscous\n")).toEqual({ texte: "Salade méchouia\nCouscous" });
    expect(lireMenu(null)).toEqual({ texte: "" });
    expect(lireMenu("x".repeat(601))).toEqual({ erreur: "tropLong" });
    expect(lireMenu(12)).toEqual({ erreur: "formulaire" });
  });
  it("réserve l'écriture à la direction et à la vie scolaire", () => {
    expect(peutEcrireLeMenu("DIRECTION")).toBe(true);
    expect(peutEcrireLeMenu("VIE_SCOLAIRE")).toBe(true);
    expect(["ENSEIGNANT", "ELEVE", "PARENT", "SUPER_ADMIN"].some(peutEcrireLeMenu)).toBe(false);
  });
});
