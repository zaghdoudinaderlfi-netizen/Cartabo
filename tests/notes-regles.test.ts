import { describe, expect, it } from "vitest";
import { formaterNote, lireFeuilleDeNotes, nettoyerTitre, parserBareme, parserNote, periodeDeLaDate } from "../lib/notes-regles";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("notes : règles", () => {
  it("le titre est obligatoire, 80 caractères au plus", () => {
    expect(nettoyerTitre("  Devoir   de contrôle 1 ")).toEqual({ titre: "Devoir de contrôle 1" });
    expect(nettoyerTitre("   ")).toEqual({ erreur: "titreObligatoire" });
    expect(nettoyerTitre("x".repeat(81))).toEqual({ erreur: "titreTropLong" });
  });

  it("le barème vaut 20 par défaut et va de 1 à 100", () => {
    expect(parserBareme("")).toBe(20);
    expect(parserBareme(null)).toBe(20);
    expect(parserBareme("10")).toBe(10);
    expect(parserBareme("100")).toBe(100);
    for (const invalide of ["0", "0,5", "101", "vingt", "-5"]) expect(parserBareme(invalide)).toBeNull();
  });

  it("une note s'écrit avec une virgule ou un point, entre 0 et le barème", () => {
    expect(parserNote("12,5", 20)).toEqual({ valeur: 12.5 });
    expect(parserNote(" 12.75 ", 20)).toEqual({ valeur: 12.75 });
    expect(parserNote("0", 20)).toEqual({ valeur: 0 });
    expect(parserNote("20", 20)).toEqual({ valeur: 20 });
    expect(parserNote("", 20)).toEqual({ valeur: null });
    expect(parserNote("20,5", 20)).toEqual({ erreur: "noteAuDessusDuBareme" });
    expect(parserNote("11", 10)).toEqual({ erreur: "noteAuDessusDuBareme" });
    for (const invalide of ["-1", "12,555", "douze", "1e1", "12,"]) expect(parserNote(invalide, 20)).toEqual({ erreur: "noteInvalide" });
  });

  it("la feuille sépare les notes, les absents et les champs vides", () => {
    const feuille = lireFeuilleDeNotes(
      [
        ["evaluationId", "x"],
        ["note-a", "14"],
        ["note-b", ""],
        ["note-c", "9,5"],
        ["absent-c", "on"],
        ["absent-d", "on"],
        ["note-", "12"],
      ],
      20
    );
    expect(feuille).toEqual({
      lignes: [
        { eleveId: "a", valeur: 14, absent: false },
        // Absent : la note tapée à côté est ignorée.
        { eleveId: "c", valeur: null, absent: true },
        { eleveId: "d", valeur: null, absent: true },
      ],
      vides: ["b"],
    });
  });

  it("une seule note invalide refuse toute la feuille", () => {
    expect(lireFeuilleDeNotes([["note-a", "14"], ["note-b", "25"]], 20)).toEqual({ erreur: "noteAuDessusDuBareme" });
    expect(lireFeuilleDeNotes([["note-a", "abc"]], 20)).toEqual({ erreur: "noteInvalide" });
  });

  it("le trimestre d'une évaluation est celui qui contient sa date", () => {
    const periodes = [
      { id: "t1", dateDebut: d("2026-09-15"), dateFin: d("2026-12-19"), cloturee: false },
      { id: "t2", dateDebut: d("2027-01-04"), dateFin: d("2027-03-20"), cloturee: false },
    ];
    expect(periodeDeLaDate(d("2026-09-15"), periodes)?.id).toBe("t1");
    expect(periodeDeLaDate(d("2026-12-19"), periodes)?.id).toBe("t1");
    expect(periodeDeLaDate(d("2027-02-01"), periodes)?.id).toBe("t2");
    // Vacances d'hiver : aucun trimestre.
    expect(periodeDeLaDate(d("2026-12-25"), periodes)).toBeNull();
  });

  it("les notes s'affichent avec une virgule", () => {
    expect(formaterNote(12.5)).toBe("12,5");
    expect(formaterNote(20)).toBe("20");
    expect(formaterNote(9.75)).toBe("9,75");
  });
});
