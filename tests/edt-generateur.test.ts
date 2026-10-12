import { describe, expect, it } from "vitest";
import { seChevauchent } from "@/lib/edt-regles";
import { CADRE_PAR_DEFAUT, decouper, diagnostiquer, genererEdt, heuresOuvertes, lireCadre, lireVolume, type CoursAPlacer, type CoursFixe, type Indisponibilite, type Probleme } from "@/lib/edt-generateur";

/** Un collège : `nClasses` classes de 28 heures, dix matières, des enseignants partagés entre trois classes au plus. */
function college(nClasses: number): Probleme {
  const matieres = [["arabe", 5, 1], ["francais", 4, 2], ["maths", 4, 2], ["anglais", 3, 1], ["sciences", 2, 2], ["physique", 2, 2], ["histoire", 2, 1], ["techno", 2, 2], ["sport", 2, 2], ["info", 2, 1]] as const;
  const cours: CoursAPlacer[] = [];
  for (let c = 0; c < nClasses; c++) {
    for (const [matiere, heures, seance] of matieres) cours.push({ id: `${matiere}-${c}`, classeId: `classe-${c}`, enseignantId: `prof-${matiere}-${Math.floor(c / 3)}`, matiereId: matiere, heures, seance });
  }
  return { cours, fixes: [], indisponibilites: [], cadre: CADRE_PAR_DEFAUT };
}

/** Vérifie qu'aucune règle intouchable n'est enfreinte, cours déjà placés compris. */
function verifier(probleme: Probleme, places: CoursFixe[]) {
  const parId = new Map(probleme.cours.map((c) => [c.id, c]));
  const tous = [...probleme.fixes, ...places].map((p) => ({ ...p, cours: parId.get(p.enseignementId)! }));
  for (let i = 0; i < tous.length; i++) {
    for (let j = i + 1; j < tous.length; j++) {
      if (!seChevauchent(tous[i], tous[j])) continue;
      expect(tous[i].cours.classeId, "classe prise deux fois").not.toBe(tous[j].cours.classeId);
      expect(tous[i].cours.enseignantId, "enseignant pris deux fois").not.toBe(tous[j].cours.enseignantId);
    }
  }
  for (const p of places) {
    const ouvertes = heuresOuvertes(probleme.cadre, p.jour);
    for (let h = p.heure; h < p.heure + p.duree; h++) {
      expect(ouvertes, `heure fermée : jour ${p.jour}, ${h} h`).toContain(h);
      expect(probleme.indisponibilites.some((i) => i.enseignantId === parId.get(p.enseignementId)!.enseignantId && i.jour === p.jour && i.heure === h), "enseignant indisponible").toBe(false);
    }
  }
  const parClasseEtJour = new Map<string, number>();
  for (const p of tous) parClasseEtJour.set(`${p.cours.classeId}:${p.jour}`, (parClasseEtJour.get(`${p.cours.classeId}:${p.jour}`) ?? 0) + p.duree);
  for (const heures of parClasseEtJour.values()) expect(heures).toBeLessThanOrEqual(probleme.cadre.maxParJour);
}

describe("générateur d'emploi du temps", () => {
  it("lit le cadre de la semaine et refuse ce qui ne tient pas", () => {
    const champs = { jours: ["1", "2", "6", "9"], debut: "8", fin: "17", pauseDebut: "12", pauseFin: "13", apresMidisLibres: ["6", "3"], maxParJour: "7" };
    expect(lireCadre(champs)).toEqual({ ok: true, jours: [1, 2, 6], debut: 8, fin: 17, pauseDebut: 12, pauseFin: 13, apresMidisLibres: [6], maxParJour: 7 });
    expect(lireCadre({ ...champs, jours: [] })).toEqual({ ok: false, erreur: "joursVides" });
    expect(lireCadre({ ...champs, fin: "20" })).toEqual({ ok: false, erreur: "horairesInvalides" });
    expect(lireCadre({ ...champs, pauseFin: "17" })).toEqual({ ok: false, erreur: "pauseInvalide" });
    expect(lireCadre({ ...champs, maxParJour: "0" })).toEqual({ ok: false, erreur: "maxInvalide" });
    expect(lireVolume("4", "2")).toEqual({ heures: 4, seance: 2 });
    expect(lireVolume("", "1")).toEqual({ heures: 0, seance: 1 });
    expect(lireVolume("21", "1")).toBeNull();
    expect(lireVolume("4", "5")).toBeNull();
  });

  it("ouvre les heures de la journée, hors pause et après-midis libres", () => {
    expect(heuresOuvertes(CADRE_PAR_DEFAUT, 1)).toEqual([8, 9, 10, 11, 14, 15, 16, 17]);
    expect(heuresOuvertes(CADRE_PAR_DEFAUT, 6)).toEqual([8, 9, 10, 11]);
    expect(heuresOuvertes({ ...CADRE_PAR_DEFAUT, jours: [1, 2] }, 3)).toEqual([]);
    expect(decouper(5, 2)).toEqual([2, 2, 1]);
    expect(decouper(0, 2)).toEqual([]);
  });

  it("place toutes les heures d'un collège de neuf classes, sans conflit ni trou pour les élèves", () => {
    const probleme = college(9);
    const proposition = genererEdt(probleme, 1);
    expect(proposition.heuresAPlacer).toBe(9 * 28);
    expect(proposition.nonPlaces).toEqual([]);
    expect(proposition.heuresPlacees).toBe(9 * 28);
    verifier(probleme, proposition.places);
    expect(proposition.trousClasses).toBe(0);
    // Une matière n'est pas deux fois dans la journée d'une classe.
    const parCoursEtJour = new Map<string, number>();
    for (const p of proposition.places) parCoursEtJour.set(`${p.enseignementId}:${p.jour}`, (parCoursEtJour.get(`${p.enseignementId}:${p.jour}`) ?? 0) + 1);
    expect([...parCoursEtJour.values()].filter((n) => n > 1)).toEqual([]);
  });

  it("redonne la même proposition pour la même graine", () => {
    const probleme = college(4);
    expect(genererEdt(probleme, 7)).toEqual(genererEdt(probleme, 7));
  });

  it("garde les cours déjà placés et ne place que les heures qui restent", () => {
    const probleme = college(3);
    probleme.fixes = [{ enseignementId: "maths-0", jour: 1, heure: 8, duree: 2 }, { enseignementId: "sport-1", jour: 2, heure: 14, duree: 2 }];
    const proposition = genererEdt(probleme, 3);
    expect(proposition.heuresAPlacer).toBe(3 * 28 - 4);
    expect(proposition.nonPlaces).toEqual([]);
    expect(proposition.places.filter((p) => p.enseignementId === "maths-0").map((p) => p.duree)).toEqual([2]);
    expect(proposition.places.some((p) => p.enseignementId === "sport-1")).toBe(false);
    verifier(probleme, proposition.places);
  });

  it("respecte les indisponibilités des enseignants", () => {
    const probleme = college(6);
    const indisponibilites: Indisponibilite[] = [];
    // L'enseignant de mathématiques des trois premières classes n'est là ni le lundi ni le mardi, ni aucun après-midi.
    for (const jour of [1, 2, 3, 4, 5, 6]) for (let heure = 8; heure < 18; heure++) if (jour <= 2 || heure >= 12) indisponibilites.push({ enseignantId: "prof-maths-0", jour, heure });
    probleme.indisponibilites = indisponibilites;
    const proposition = genererEdt(probleme, 2);
    expect(proposition.nonPlaces).toEqual([]);
    verifier(probleme, proposition.places);
    expect(proposition.places.filter((p) => p.enseignementId.startsWith("maths-") && Number(p.enseignementId.slice(6)) < 3).every((p) => p.jour >= 3 && p.heure + p.duree <= 12)).toBe(true);
  });

  it("dit ce qui ne tient pas, et pourquoi", () => {
    const cadre = { ...CADRE_PAR_DEFAUT, jours: [1], apresMidisLibres: [] };
    const cours: CoursAPlacer[] = [
      { id: "a", classeId: "c1", enseignantId: "p1", matiereId: "m1", heures: 6, seance: 2 },
      { id: "b", classeId: "c1", enseignantId: "p2", matiereId: "m2", heures: 4, seance: 2 },
      { id: "c", classeId: "c2", enseignantId: "p3", matiereId: "m3", heures: 2, seance: 2 },
    ];
    // p3 n'est jamais disponible ; c1 demande dix heures dans une journée de huit.
    const indisponibilites = heuresOuvertes(cadre, 1).map((heure) => ({ enseignantId: "p3", jour: 1, heure }));
    const probleme = { cours, fixes: [], indisponibilites, cadre };
    expect(diagnostiquer(probleme)).toEqual([{ type: "classe", id: "c1", heures: 10, capacite: 8 }, { type: "enseignant", id: "p3", heures: 2, capacite: 0 }]);
    const proposition = genererEdt(probleme, 1);
    verifier(probleme, proposition.places);
    expect(proposition.heuresPlacees).toBe(8);
    expect(proposition.nonPlaces).toContainEqual({ enseignementId: "c", duree: 2, raison: "enseignantIndisponible" });
    expect(proposition.nonPlaces.filter((n) => n.enseignementId !== "c")).toEqual([{ enseignementId: expect.any(String), duree: 2, raison: "classeComplete" }]);
  });

  it("répond vite pour un grand établissement", () => {
    const probleme = college(30);
    const debut = Date.now();
    const proposition = genererEdt(probleme, 1);
    const duree = Date.now() - debut;
    verifier(probleme, proposition.places);
    expect(proposition.nonPlaces).toEqual([]);
    expect(duree).toBeLessThan(5000);
  });
});
