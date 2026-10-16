import { describe, expect, it } from "vitest";
import {
  aujourdHui,
  comparerMarques,
  compterAbsences,
  compterRemarques,
  estAnniversaire,
  heureDeCoursCourante,
  lireMarques,
  lireRemarques,
  lireRemarquesNotifiees,
  nettoyerMotif,
  parserHeure,
  remarquesANotifier,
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

  it("un retard garde ses minutes, de 1 à 240 ; une absence n'en a pas", () => {
    const marques = lireMarques([
      ["eleve-a", "RETARD"], ["minutes-a", "10"],
      ["eleve-b", "RETARD"], ["minutes-b", "0"],
      ["eleve-c", "RETARD"], ["minutes-c", "999"],
      ["eleve-d", "ABSENCE"], ["minutes-d", "15"],
      ["minutes-e", "5"],
    ]);
    expect(marques).toEqual([
      { eleveId: "a", type: "RETARD", minutes: 10 },
      { eleveId: "b", type: "RETARD" },
      { eleveId: "c", type: "RETARD" },
      { eleveId: "d", type: "ABSENCE" },
    ]);
    // Changer les minutes d'un retard est une correction ; ne rien changer n'en est pas une.
    const avant = [{ eleveId: "a", type: "RETARD" as const, minutes: 10 }, { eleveId: "b", type: "RETARD" as const, minutes: null }];
    expect(comparerMarques(avant, [{ eleveId: "a", type: "RETARD", minutes: 20 }, { eleveId: "b", type: "RETARD" }])).toEqual({
      aCreer: [],
      aChanger: [{ eleveId: "a", type: "RETARD", minutes: 20 }],
      aRetirer: [],
    });
  });

  it("punition, exclusion et dispense se cochent ; observation et encouragement s'écrivent", () => {
    const remarques = lireRemarques([
      ["eleve-a", "ABSENCE"],
      ["punition-a", "1"],
      ["exclusion-b", "1"],
      ["dispense-c", ""],
      ["observation-a", "  Bavarde   beaucoup "],
      ["observation-b", "   "],
      ["encouragement-c", "x".repeat(250)],
      ["punition-", "1"],
    ]);
    expect(remarques).toEqual([
      { eleveId: "a", type: "PUNITION", texte: "" },
      { eleveId: "b", type: "EXCLUSION", texte: "" },
      { eleveId: "a", type: "OBSERVATION", texte: "Bavarde beaucoup" },
      { eleveId: "c", type: "ENCOURAGEMENT", texte: "x".repeat(200) },
    ]);
  });

  it("les parents sont prévenus des punitions, exclusions et encouragements nouveaux seulement", () => {
    const feuille = [
      { eleveId: "a", type: "PUNITION" as const, texte: "" },
      { eleveId: "a", type: "OBSERVATION" as const, texte: "Bavarde" },
      { eleveId: "b", type: "DISPENSE" as const, texte: "" },
      { eleveId: "b", type: "EXCLUSION" as const, texte: "" },
      { eleveId: "c", type: "ENCOURAGEMENT" as const, texte: "Bravo" },
    ];
    // Premier enregistrement : ni l'observation ni la dispense ne préviennent.
    expect(remarquesANotifier([], feuille).map((r) => `${r.type}-${r.eleveId}`)).toEqual(["PUNITION-a", "EXCLUSION-b", "ENCOURAGEMENT-c"]);
    // Feuille corrigée : ce qui était déjà noté ne repart pas ; une punition pour un autre élève, si.
    const avant = [{ eleveId: "a", type: "PUNITION" as const }, { eleveId: "b", type: "EXCLUSION" as const }, { eleveId: "c", type: "ENCOURAGEMENT" as const }];
    expect(remarquesANotifier(avant, [...feuille, { eleveId: "c", type: "PUNITION", texte: "" }])).toEqual([{ eleveId: "c", type: "PUNITION", texte: "" }]);
  });

  it("la direction choisit les remarques qui préviennent les parents", () => {
    const feuille = [
      { eleveId: "a", type: "PUNITION" as const, texte: "" },
      { eleveId: "a", type: "OBSERVATION" as const, texte: "Bavarde" },
    ];
    expect(remarquesANotifier([], feuille, ["OBSERVATION"]).map((r) => r.type)).toEqual(["OBSERVATION"]);
    expect(remarquesANotifier([], feuille, [])).toEqual([]);
    expect(lireRemarquesNotifiees([["notifier-ENCOURAGEMENT", "1"], ["notifier-PUNITION", "1"], ["notifier-INCONNU", "1"], ["notifier-DISPENSE", ""], ["autre", "1"]])).toEqual(["PUNITION", "ENCOURAGEMENT"]);
  });

  it("le décompte des remarques donne chaque type, même absent", () => {
    expect(compterRemarques([{ type: "PUNITION" }, { type: "PUNITION" }, { type: "ENCOURAGEMENT" }])).toEqual({ PUNITION: 2, EXCLUSION: 0, DISPENSE: 0, OBSERVATION: 0, ENCOURAGEMENT: 1 });
  });

  it("l'anniversaire tombe le jour et le mois de la naissance", () => {
    expect(estAnniversaire(d("2012-10-13"), d("2026-10-13"))).toBe(true);
    expect(estAnniversaire(d("2012-10-14"), d("2026-10-13"))).toBe(false);
    expect(estAnniversaire(null, d("2026-10-13"))).toBe(false);
    // Né un 29 février : fêté le 28 les années ordinaires, le 29 les années bissextiles.
    expect(estAnniversaire(d("2012-02-29"), d("2027-02-28"))).toBe(true);
    expect(estAnniversaire(d("2012-02-29"), d("2028-02-28"))).toBe(false);
    expect(estAnniversaire(d("2012-02-29"), d("2028-02-29"))).toBe(true);
  });
});
