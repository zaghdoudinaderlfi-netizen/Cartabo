import { describe, expect, it } from "vitest";
import {
  aujourdHui,
  comparerMarques,
  compterAbsences,
  heureDeCoursCourante,
  lireMarques,
  nettoyerMotif,
  parserHeure,
  validerDateAppel,
} from "../lib/absences-regles";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const annee = { dateDebut: d("2026-09-15"), dateFin: d("2027-06-30") };

describe("absences : règles", () => {
  it("le jour et l'heure courants sont ceux de la Tunisie", () => {
    // 23 h 30 UTC le 9 octobre : déjà le 10 octobre, 0 h 30, à Tunis.
    expect(aujourdHui(new Date("2026-10-09T23:30:00Z"))).toEqual(d("2026-10-10"));
    expect(aujourdHui(new Date("2026-10-09T12:00:00Z"))).toEqual(d("2026-10-09"));
    expect(heureDeCoursCourante(new Date("2026-10-09T09:20:00Z"))).toBe(10);
    // Hors des heures de cours : ramenée à la première ou à la dernière.
    expect(heureDeCoursCourante(new Date("2026-10-09T03:00:00Z"))).toBe(8);
    expect(heureDeCoursCourante(new Date("2026-10-09T21:00:00Z"))).toBe(18);
  });

  it("une heure de cours est un entier de 8 à 18", () => {
    expect(parserHeure("8")).toBe(8);
    expect(parserHeure("18")).toBe(18);
    for (const invalide of ["7", "19", "8.5", "", "abc", null, 9]) expect(parserHeure(invalide)).toBeNull();
  });

  it("un appel se fait dans l'année scolaire, pas dans le futur, et se corrige pendant 7 jours", () => {
    const jour = d("2026-10-09");
    expect(validerDateAppel(d("2026-10-09"), annee, jour)).toBeNull();
    expect(validerDateAppel(d("2026-10-02"), annee, jour)).toBeNull();
    expect(validerDateAppel(d("2026-10-01"), annee, jour)).toBe("appelTropAncien");
    expect(validerDateAppel(d("2026-10-10"), annee, jour)).toBe("dateFuture");
    expect(validerDateAppel(d("2026-09-14"), annee, d("2026-09-16"))).toBe("dateHorsAnnee");
    expect(validerDateAppel(d("2027-07-01"), annee, d("2027-07-02"))).toBe("dateHorsAnnee");
  });

  it("la feuille d'appel ne retient que les absents et les retards", () => {
    const marques = lireMarques([
      ["classeId", "c1"],
      ["eleve-a", "ABSENCE"],
      ["eleve-b", "PRESENT"],
      ["eleve-c", "RETARD"],
      ["eleve-d", "n'importe quoi"],
      ["eleve-", "ABSENCE"],
      ["eleve-a", "RETARD"],
    ]);
    expect(marques).toEqual([
      { eleveId: "a", type: "RETARD" },
      { eleveId: "c", type: "RETARD" },
    ]);
  });

  it("corriger un appel ne touche que ce qui change", () => {
    const ecart = comparerMarques(
      [
        { eleveId: "a", type: "ABSENCE" },
        { eleveId: "b", type: "ABSENCE" },
        { eleveId: "c", type: "RETARD" },
      ],
      [
        { eleveId: "a", type: "ABSENCE" },
        { eleveId: "b", type: "RETARD" },
        { eleveId: "d", type: "ABSENCE" },
      ]
    );
    expect(ecart).toEqual({
      aCreer: [{ eleveId: "d", type: "ABSENCE" }],
      aChanger: [{ eleveId: "b", type: "RETARD" }],
      aRetirer: ["c"],
    });
  });

  it("le motif est facultatif et limité à 200 caractères", () => {
    expect(nettoyerMotif("  certificat   médical ")).toEqual({ motif: "certificat médical" });
    expect(nettoyerMotif("")).toEqual({ motif: null });
    expect(nettoyerMotif(null)).toEqual({ motif: null });
    expect(nettoyerMotif("x".repeat(201))).toEqual({ erreur: "motifTropLong" });
  });

  it("le décompte sépare absences, retards et absences non justifiées", () => {
    expect(
      compterAbsences([
        { type: "ABSENCE", statut: "NON_JUSTIFIEE" },
        { type: "ABSENCE", statut: "JUSTIFIEE" },
        { type: "RETARD", statut: "NON_JUSTIFIEE" },
      ])
    ).toEqual({ absences: 2, retards: 1, nonJustifiees: 1 });
  });
});
