import { describe, expect, it } from "vitest";
import { lireTravail, nettoyerTexte, validerSeance } from "../lib/cahier-regles";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const annee = { dateDebut: d("2026-09-15"), dateFin: d("2027-06-30") };

describe("cahier de textes : règles", () => {
  it("le texte garde ses lignes, sans espaces ni lignes vides en trop", () => {
    expect(nettoyerTexte("  Chapitre 2  \r\n\r\n\r\n\r\nExercices 1 à 4   \n")).toEqual({ texte: "Chapitre 2\n\nExercices 1 à 4" });
    expect(nettoyerTexte(null)).toEqual({ texte: "" });
    expect(nettoyerTexte("x".repeat(2000))).toEqual({ texte: "x".repeat(2000) });
    expect(nettoyerTexte("x".repeat(2001))).toEqual({ erreur: "texteTropLong" });
  });

  it("un travail sans description n'existe pas ; avec description, il lui faut une date", () => {
    expect(lireTravail("", d("2026-10-12"))).toEqual({ travail: null });
    expect(lireTravail("Exercice 5", null)).toEqual({ erreur: "travailSansDate" });
    expect(lireTravail("Exercice 5", d("2026-10-12"))).toEqual({ travail: { description: "Exercice 5", pourLe: d("2026-10-12") } });
  });

  it("une séance a un contenu et une date dans l'année scolaire", () => {
    const seance = { date: d("2026-10-09"), contenu: "Les fractions", travail: null };
    expect(validerSeance(seance, annee)).toBeNull();
    expect(validerSeance({ ...seance, contenu: "" }, annee)).toBe("contenuObligatoire");
    expect(validerSeance({ ...seance, date: d("2026-09-14") }, annee)).toBe("dateHorsAnnee");
    expect(validerSeance({ ...seance, date: d("2027-07-01") }, annee)).toBe("dateHorsAnnee");
    // Une séance à venir est acceptée : l'enseignant prépare son cahier.
    expect(validerSeance({ ...seance, date: d("2027-05-01") }, annee)).toBeNull();
  });

  it("le travail est pour le jour de la séance ou après, dans l'année", () => {
    const avec = (pourLe: string) => ({ date: d("2026-10-09"), contenu: "x", travail: { description: "y", pourLe: d(pourLe) } });
    expect(validerSeance(avec("2026-10-09"), annee)).toBeNull();
    expect(validerSeance(avec("2026-10-16"), annee)).toBeNull();
    expect(validerSeance(avec("2026-10-08"), annee)).toBe("echeanceAvantSeance");
    expect(validerSeance(avec("2027-07-01"), annee)).toBe("echeanceHorsAnnee");
  });
});
