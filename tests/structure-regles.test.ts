import { describe, expect, it } from "vitest";
import {
  dateIso,
  libelleAnnee,
  nettoyerCode,
  nettoyerNom,
  parserCoefficient,
  parserDate,
  trimestresParDefaut,
  validerAnnee,
  validerPeriode,
} from "../lib/structure-regles";

const d = (iso: string) => parserDate(iso)!;

describe("dates", () => {
  it("accepte une date de champ HTML et refuse le reste", () => {
    expect(dateIso(d("2026-09-15"))).toBe("2026-09-15");
    for (const valeur of ["", "15/09/2026", "2026-9-15", "2026-02-31", "2026-13-01", null, 20260915]) {
      expect(parserDate(valeur)).toBeNull();
    }
  });

  it("nomme l'année d'après ses dates", () => {
    expect(libelleAnnee(d("2026-09-15"), d("2027-06-30"))).toBe("2026-2027");
    expect(libelleAnnee(d("2027-01-10"), d("2027-12-20"))).toBe("2027");
  });

  it("refuse une année inversée, vide, trop courte ou de plus d'un an", () => {
    expect(validerAnnee(d("2026-09-15"), d("2026-11-30"))).toBe("anneeTropCourte");
    expect(validerAnnee(d("2026-09-15"), d("2027-06-30"))).toBeNull();
    expect(validerAnnee(d("2027-06-30"), d("2026-09-15"))).toBe("datesInversees");
    expect(validerAnnee(d("2026-09-15"), d("2026-09-15"))).toBe("datesInversees");
    expect(validerAnnee(d("2026-09-15"), d("2027-09-17"))).toBe("anneeTropLongue");
  });
});

describe("périodes", () => {
  const annee = { dateDebut: d("2026-09-15"), dateFin: d("2027-06-30") };
  const t1 = { dateDebut: d("2026-09-15"), dateFin: d("2026-12-19") };
  const t3 = { dateDebut: d("2027-04-05"), dateFin: d("2027-06-30") };

  it("accepte une période dans l'année, sans chevauchement", () => {
    expect(validerPeriode({ dateDebut: d("2027-01-04"), dateFin: d("2027-03-20") }, annee, [t1, t3])).toBeNull();
  });

  it("refuse une période inversée, hors de l'année ou qui en chevauche une autre", () => {
    expect(validerPeriode({ dateDebut: d("2027-03-20"), dateFin: d("2027-01-04") }, annee, [])).toBe("datesInversees");
    expect(validerPeriode({ dateDebut: d("2026-09-01"), dateFin: d("2026-12-19") }, annee, [])).toBe("periodeHorsAnnee");
    expect(validerPeriode({ dateDebut: d("2027-04-05"), dateFin: d("2027-07-05") }, annee, [])).toBe("periodeHorsAnnee");
    // Le même jour dans deux trimestres est un chevauchement.
    expect(validerPeriode({ dateDebut: d("2026-12-19"), dateFin: d("2027-03-20") }, annee, [t1, t3])).toBe("periodesChevauchent");
    expect(validerPeriode({ dateDebut: d("2027-01-04"), dateFin: d("2027-04-05") }, annee, [t1, t3])).toBe("periodesChevauchent");
  });

  it("propose trois trimestres valides qui couvrent toute l'année", () => {
    for (const [debut, fin] of [["2026-09-15", "2027-06-30"], ["2027-01-01", "2027-12-31"], ["2026-09-01", "2026-11-30"]]) {
      const a = { dateDebut: d(debut), dateFin: d(fin) };
      expect(validerAnnee(a.dateDebut, a.dateFin)).toBeNull();
      const trimestres = trimestresParDefaut(a.dateDebut, a.dateFin);
      expect(trimestres.map((t) => t.ordre)).toEqual([1, 2, 3]);
      expect(dateIso(trimestres[0].dateDebut)).toBe(debut);
      expect(dateIso(trimestres[2].dateFin)).toBe(fin);
      trimestres.forEach((t, i) => {
        expect(validerPeriode(t, a, trimestres.filter((_, j) => j !== i))).toBeNull();
      });
      // Pas de jour perdu entre deux trimestres.
      expect(trimestres[1].dateDebut.getTime() - trimestres[0].dateFin.getTime()).toBe(24 * 3600 * 1000);
      expect(trimestres[2].dateDebut.getTime() - trimestres[1].dateFin.getTime()).toBe(24 * 3600 * 1000);
    }
  });
});

describe("saisies", () => {
  it("nettoie un nom", () => {
    expect(nettoyerNom("  7   B 1 ")).toEqual({ nom: "7 B 1" });
    expect(nettoyerNom("   ")).toEqual({ erreur: "nomObligatoire" });
    expect(nettoyerNom("x".repeat(81))).toEqual({ erreur: "nomTropLong" });
    expect(nettoyerNom(null)).toEqual({ erreur: "formulaire" });
  });

  it("normalise un code de matière", () => {
    expect(nettoyerCode(" sc physiques ")).toBe("SC_PHYSIQUES");
    expect(nettoyerCode("hist-geo")).toBe("HIST_GEO");
    for (const valeur of ["A", "éveil", "X".repeat(21), "a;b", null]) expect(nettoyerCode(valeur)).toBeNull();
  });

  it("lit un coefficient, vide = hors programme", () => {
    expect(parserCoefficient("2")).toBe(2);
    expect(parserCoefficient("1,5")).toBe(1.5);
    expect(parserCoefficient(" 0.25 ")).toBe(0.25);
    expect(parserCoefficient("")).toBeNull();
    for (const valeur of ["0", "-1", "21", "abc", "1.234", "1e2", null]) expect(parserCoefficient(valeur)).toBeUndefined();
  });
});
