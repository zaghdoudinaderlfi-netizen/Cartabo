import { describe, expect, it } from "vitest";
import { etatDeLAppel, formaterPlage, jourDeLaSemaine, lireCreneau, minutesDeTunis, seChevauchent, teinteDe, TEINTES_EDT } from "../lib/edt-regles";

describe("emploi du temps : créneaux", () => {
  const champs = { enseignementId: "e1", jour: "1", heure: "8", duree: "2", salle: "  Salle   12 " };

  it("un créneau valide est lu et nettoyé", () => {
    expect(lireCreneau(champs)).toEqual({ ok: true, enseignementId: "e1", jour: 1, heure: 8, duree: 2, salle: "Salle 12" });
    expect(lireCreneau({ ...champs, salle: null })).toMatchObject({ ok: true, salle: "" });
  });

  it("le jour, l'heure et la durée sont bornés : pas de dimanche, pas de cours après 19 h", () => {
    expect(lireCreneau({ ...champs, jour: "7" })).toEqual({ ok: false, erreur: "jourInvalide" });
    expect(lireCreneau({ ...champs, jour: "0" })).toEqual({ ok: false, erreur: "jourInvalide" });
    expect(lireCreneau({ ...champs, heure: "7" })).toEqual({ ok: false, erreur: "heureInvalide" });
    expect(lireCreneau({ ...champs, heure: "19" })).toEqual({ ok: false, erreur: "heureInvalide" });
    expect(lireCreneau({ ...champs, heure: "18", duree: "1" })).toMatchObject({ ok: true });
    expect(lireCreneau({ ...champs, heure: "18", duree: "2" })).toEqual({ ok: false, erreur: "dureeInvalide" });
    expect(lireCreneau({ ...champs, duree: "5" })).toEqual({ ok: false, erreur: "dureeInvalide" });
    expect(lireCreneau({ ...champs, duree: "1.5" })).toEqual({ ok: false, erreur: "dureeInvalide" });
    expect(lireCreneau({ ...champs, enseignementId: "" })).toEqual({ ok: false, erreur: "formulaire" });
    expect(lireCreneau({ ...champs, salle: "x".repeat(31) })).toEqual({ ok: false, erreur: "salleTropLongue" });
  });

  it("deux cours se chevauchent s'ils partagent une heure du même jour ; deux cours qui se suivent, non", () => {
    const c = (jour: number, heure: number, duree: number) => ({ jour, heure, duree });
    expect(seChevauchent(c(1, 8, 2), c(1, 9, 1))).toBe(true);
    expect(seChevauchent(c(1, 9, 1), c(1, 8, 2))).toBe(true);
    expect(seChevauchent(c(1, 8, 2), c(1, 10, 1))).toBe(false);
    expect(seChevauchent(c(1, 8, 2), c(2, 8, 2))).toBe(false);
  });

  it("le jour de la semaine se lit sur la date du calendrier : lundi 1, dimanche 7", () => {
    expect(jourDeLaSemaine(new Date("2026-10-12T00:00:00Z"))).toBe(1);
    expect(jourDeLaSemaine(new Date("2026-10-10T00:00:00Z"))).toBe(6);
    expect(jourDeLaSemaine(new Date("2026-10-11T00:00:00Z"))).toBe(7);
  });

  it("l'heure est celle de Tunis", () => {
    expect(minutesDeTunis(new Date("2026-10-10T07:30:00Z"))).toBe(8 * 60 + 30);
    expect(minutesDeTunis(new Date("2026-10-10T23:30:00Z"))).toBe(30);
  });

  it("une matière garde toujours la même couleur", () => {
    expect(teinteDe("matiere-1")).toBe(teinteDe("matiere-1"));
    expect(TEINTES_EDT).toContain(teinteDe("matiere-2"));
    expect(formaterPlage({ heure: 8, duree: 2 })).toBe("08:00 – 10:00");
  });
});

describe("emploi du temps : fenêtre de l'appel", () => {
  const cours = { heure: 10, duree: 2 }; // 10 h – 12 h

  it("l'appel s'ouvre 5 minutes avant le cours", () => {
    expect(etatDeLAppel(cours, 9 * 60 + 54)).toBe("aVenir");
    expect(etatDeLAppel(cours, 9 * 60 + 55)).toBe("ouvert");
  });

  it("il reste ouvert pendant le cours et 15 minutes après, puis se verrouille", () => {
    expect(etatDeLAppel(cours, 11 * 60)).toBe("ouvert");
    expect(etatDeLAppel(cours, 12 * 60 + 15)).toBe("ouvert");
    expect(etatDeLAppel(cours, 12 * 60 + 16)).toBe("ferme");
    expect(etatDeLAppel(cours, 17 * 60)).toBe("ferme");
  });
});
