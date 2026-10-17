import { describe, expect, it } from "vitest";
import { feriesAAjouter, feriesTunisie, lundiDe, numeroDeSemaine, sansCoursLe, semaineDemandee, semainesDeLAnnee, validerPeriode } from "../lib/calendrier-regles";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const annee = { dateDebut: d("2026-09-15"), dateFin: d("2027-06-30") };

describe("calendrier scolaire : règles", () => {
  it("les fériés fixes de Tunisie tombent à leur date, les fêtes religieuses sont calculées et estimées", () => {
    const feries = feriesTunisie(annee.dateDebut, annee.dateFin);
    const date = (cle: string) => feries.find((f) => f.cle === cle);
    expect(date("evacuation")).toEqual({ cle: "evacuation", debut: d("2026-10-15"), fin: d("2026-10-15"), estime: false });
    expect(date("revolution")?.debut).toEqual(d("2026-12-17"));
    expect(date("nouvel-an")?.debut).toEqual(d("2027-01-01"));
    expect(date("fete-travail")?.debut).toEqual(d("2027-05-01"));
    // Hors de l'année scolaire : pas de fête de la République (25 juillet).
    expect(date("republique")).toBeUndefined();
    // Aïd el-Fitr 1448 : deux jours, autour du 9-10 mars 2027 selon le calendrier Umm al-Qura.
    const fitr = date("aid-fitr")!;
    expect(fitr.estime).toBe(true);
    expect(fitr.fin.getTime() - fitr.debut.getTime()).toBe(24 * 3600 * 1000);
    expect(fitr.debut >= d("2027-03-08") && fitr.debut <= d("2027-03-11")).toBe(true);
    // Mouled 1448 : le 25 août 2026, avant la rentrée ; Ras el Am el Hejri 1449 : début juin 2027.
    expect(date("mouled")).toBeUndefined();
    expect(date("ras-am-hejri")!.debut >= d("2027-06-04") && date("ras-am-hejri")!.debut <= d("2027-06-08")).toBe(true);
  });

  it("semaines : lundi, numéro ISO, semaines de vacances", () => {
    expect(lundiDe(d("2026-10-17"))).toEqual(d("2026-10-12"));
    expect(lundiDe(d("2026-10-12"))).toEqual(d("2026-10-12"));
    expect(numeroDeSemaine(d("2026-10-16"))).toBe(42);
    expect(numeroDeSemaine(d("2027-01-01"))).toBe(53);
    const vacances = [{ type: "VACANCES" as const, debut: d("2026-12-21"), fin: d("2027-01-03"), libelle: "Hiver", cle: null }];
    const semaines = semainesDeLAnnee(annee, vacances);
    expect(semaines[0].lundi).toEqual(d("2026-09-14"));
    expect(semaines.at(-1)!.lundi).toEqual(d("2027-06-28"));
    expect(semaines.filter((s) => s.sansCours).map((s) => s.lundi)).toEqual([d("2026-12-21"), d("2026-12-28")]);
    expect(sansCoursLe(d("2026-12-25"), vacances)?.libelle).toBe("Hiver");
    expect(sansCoursLe(d("2027-01-04"), vacances)).toBeNull();
  });

  it("la semaine de l'adresse est ramenée à son lundi ; sinon celle du jour", () => {
    expect(semaineDemandee("2026-11-05", d("2026-10-17"))).toEqual(d("2026-11-02"));
    for (const v of [undefined, "", "demain", "2026-13-45"]) expect(semaineDemandee(v, d("2026-10-17"))).toEqual(d("2026-10-12"));
  });

  it("une période se saisit dans l'année, début avant fin, avec un libellé", () => {
    expect(validerPeriode({ debut: d("2026-12-21"), fin: d("2027-01-03"), libelle: "Hiver" }, annee)).toBeNull();
    expect(validerPeriode({ debut: d("2027-01-03"), fin: d("2026-12-21"), libelle: "Hiver" }, annee)).toBe("ordreDates");
    expect(validerPeriode({ debut: d("2026-09-01"), fin: d("2026-09-02"), libelle: "Avant" }, annee)).toBe("horsAnnee");
    expect(validerPeriode({ debut: d("2026-12-21"), fin: d("2026-12-21"), libelle: "" }, annee)).toBe("libelleObligatoire");
  });

  it("charger les fériés une deuxième fois n'ajoute rien", () => {
    const calcules = feriesTunisie(annee.dateDebut, annee.dateFin);
    expect(feriesAAjouter(calcules, calcules.slice(0, 2))).toHaveLength(calcules.length - 2);
    expect(feriesAAjouter(calcules, calcules)).toEqual([]);
  });
});
