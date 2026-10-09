import { describe, expect, it } from "vitest";
import { coursSansCahier, normaliserLienVisio } from "../lib/tableau-de-bord-regles";

describe("classe à distance : adresse de la salle", () => {
  it("accepte une adresse https complète et la normalise", () => {
    expect(normaliserLienVisio("  https://meet.example.org/abc-defg  ")).toEqual({ lien: "https://meet.example.org/abc-defg" });
  });

  it("une saisie vide retire le lien", () => {
    expect(normaliserLienVisio("")).toEqual({ lien: null });
    expect(normaliserLienVisio("   ")).toEqual({ lien: null });
    expect(normaliserLienVisio(null)).toEqual({ lien: null });
  });

  it("refuse tout ce qui n'est pas une adresse https complète", () => {
    for (const valeur of ["http://meet.example.org/abc", "javascript:alert(1)", "data:text/html,x", "meet.example.org/abc", "https://localhost/x", "https://moi:secret@meet.example.org/abc", "//meet.example.org"]) {
      expect(normaliserLienVisio(valeur), valeur).toEqual({ erreur: "lienInvalide" });
    }
    expect(normaliserLienVisio(42)).toEqual({ erreur: "formulaire" });
    expect(normaliserLienVisio(`https://meet.example.org/${"a".repeat(300)}`)).toEqual({ erreur: "lienTropLong" });
  });
});

describe("cahiers de textes à compléter", () => {
  const jour = (n: number) => new Date(Date.UTC(2026, 9, n));

  it("garde les cours dont l'appel est fait et le cahier vide, une fois par classe, matière et jour", () => {
    const appels = [
      { classeId: "c1", matiereId: "m1", date: jour(9), heure: 10 },
      { classeId: "c1", matiereId: "m1", date: jour(9), heure: 8 }, // même cours, autre heure
      { classeId: "c1", matiereId: "m2", date: jour(9), heure: 11 }, // cahier rempli
      { classeId: "c2", matiereId: "m1", date: jour(8), heure: 9 },
      { classeId: "c2", matiereId: null, date: jour(8), heure: 14 }, // créneau ouvert par la vie scolaire
    ];
    const seances = [
      { classeId: "c1", matiereId: "m2", date: jour(9) },
      { classeId: "c2", matiereId: "m1", date: jour(7) }, // un autre jour : ne compte pas
    ];
    expect(coursSansCahier(appels, seances).map((a) => `${a.classeId}-${a.matiereId}-${a.heure}`)).toEqual(["c1-m1-10", "c2-m1-9"]);
  });
});
