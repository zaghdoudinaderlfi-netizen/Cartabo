import { describe, expect, it } from "vitest";
import { cheminDuDepot, enRetard, lireCasier, lireMessage } from "../lib/casier-regles";

describe("casier : règles", () => {
  it("un casier a un titre, et au besoin une consigne et une date limite", () => {
    expect(lireCasier({ titre: "  Exposé   sur Carthage ", consigne: " Trois pages.\r\nEn PDF. ", pourLe: "2026-11-20" })).toEqual({ casier: { titre: "Exposé sur Carthage", consigne: "Trois pages.\nEn PDF.", pourLe: new Date("2026-11-20T00:00:00Z") } });
    expect(lireCasier({ titre: "T", consigne: null, pourLe: "" })).toEqual({ casier: { titre: "T", consigne: "", pourLe: null } });
    expect(lireCasier({ titre: " ", consigne: "", pourLe: "" })).toEqual({ erreur: "titreObligatoire" });
    expect(lireCasier({ titre: "a".repeat(121), consigne: "", pourLe: "" })).toEqual({ erreur: "titreTropLong" });
    expect(lireCasier({ titre: "T", consigne: "a".repeat(1001), pourLe: "" })).toEqual({ erreur: "consigneTropLongue" });
    expect(lireCasier({ titre: "T", consigne: "", pourLe: "demain" })).toEqual({ erreur: "dateInvalide" });
    expect(lireCasier({ titre: 3, consigne: "", pourLe: "" })).toEqual({ erreur: "formulaire" });
    expect(lireMessage("  Bonjour.\r\nVoici. ")).toEqual({ message: "Bonjour.\nVoici." });
    expect(lireMessage(null)).toEqual({ message: "" });
    expect(lireMessage("a".repeat(1001))).toEqual({ erreur: "messageTropLong" });
    expect(lireMessage(4)).toEqual({ erreur: "formulaire" });
  });

  it("un dépôt est en retard après la fin du jour limite, à l'heure de Tunis", () => {
    const pourLe = new Date("2026-11-20T00:00:00Z");
    expect(enRetard(new Date("2026-11-20T22:59:00Z"), pourLe)).toBe(false); // 23 h 59 à Tunis
    expect(enRetard(new Date("2026-11-20T23:00:00Z"), pourLe)).toBe(true); // minuit à Tunis, le 21
    expect(enRetard(new Date("2026-11-19T10:00:00Z"), pourLe)).toBe(false);
    expect(enRetard(null, pourLe)).toBe(false);
    expect(enRetard(new Date("2030-01-01T00:00:00Z"), null)).toBe(false);
  });

  it("un fichier ne se range que dans le dossier de son élève, dans son casier", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    expect(cheminDuDepot(`ecole/casier/c1/e1/${id}.pdf`, "ecole", "c1", "e1")).toBe(true);
    for (const chemin of [`ecole/casier/c1/e2/${id}.pdf`, `ecole/casier/c2/e1/${id}.pdf`, `autre/casier/c1/e1/${id}.pdf`, `ecole/casier/c1/e1/../e2/${id}.pdf`, `ecole/casier/c1/e1/${id}.html`, `ecole/casier/c1/e1/${id}.pdf.exe`, `ecole/casier/c1/e1/x.pdf`, 4, null]) expect(cheminDuDepot(chemin, "ecole", "c1", "e1")).toBe(false);
  });
});
