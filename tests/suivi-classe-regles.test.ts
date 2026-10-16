import { describe, expect, it } from "vitest";
import { estEnRetard, suiviParEleve } from "../lib/suivi-classe-regles";

const d = (iso: string) => new Date(iso);

describe("suivi de la classe : règles", () => {
  const activites = {
    lecons: [{ id: "l1" }, { id: "l2" }],
    quiz: [{ id: "q1" }, { id: "q2" }],
    fiches: [{ id: "f1" }],
    casiers: [{ id: "c1", pourLe: d("2026-10-10T00:00:00.000Z") }],
    directs: [{ id: "d1" }, { id: "d2" }, { id: "d3" }],
  };

  it("compte ce que chaque élève a fait, avec la moyenne de son meilleur passage", () => {
    const suivi = suiviParEleve(["a", "b"], activites, {
      lectures: [
        { leconId: "l1", eleveId: "a" },
        // Leçon d'un autre chapitre : ignorée.
        { leconId: "autre", eleveId: "b" },
      ],
      tentatives: [
        { quizId: "q1", eleveId: "a", score: 2, total: 4 },
        { quizId: "q1", eleveId: "a", score: 4, total: 4 },
        { quizId: "q2", eleveId: "a", score: 1, total: 2 },
        // Quiz d'un autre enseignant ou d'une autre classe : ignoré.
        { quizId: "autre", eleveId: "a", score: 0, total: 5 },
      ],
      rendus: [
        { ficheId: "f1", eleveId: "a", rendueLe: d("2026-10-01") },
        // Commencé mais pas rendu : ne compte pas.
        { ficheId: "f1", eleveId: "b", rendueLe: null },
      ],
      depots: [{ casierId: "c1", eleveId: "a", deposeLe: d("2026-10-11T08:00:00.000Z") }],
      presences: [
        { coursId: "d1", eleveId: "a" },
        { coursId: "d2", eleveId: "a" },
        { coursId: "d1", eleveId: "b" },
      ],
    });
    expect(suivi.get("a")).toEqual({
      lecons: { lues: 1, total: 2 },
      quiz: { faits: 2, total: 2, moyenne: 75 },
      fiches: { rendues: 1, total: 1 },
      casier: { deposes: 1, total: 1, enRetard: 1 },
      direct: { presents: 2, total: 3 },
      taux: 1,
      aRelancer: false,
    });
    expect(suivi.get("b")).toMatchObject({ lecons: { lues: 0, total: 2 }, quiz: { faits: 0, moyenne: null }, fiches: { rendues: 0 }, direct: { presents: 1 }, taux: 0, aRelancer: true });
  });

  it("sans travail proposé, personne n'est à relancer", () => {
    expect(suiviParEleve(["a"], { lecons: [], quiz: [], fiches: [], casiers: [], directs: [] }, { lectures: [], tentatives: [], rendus: [], depots: [], presences: [] }).get("a")).toMatchObject({ taux: null, aRelancer: false });
  });

  it("un dépôt est en retard après la fin du jour annoncé", () => {
    const pourLe = d("2026-10-10T00:00:00.000Z");
    expect(estEnRetard(d("2026-10-10T23:59:00.000Z"), pourLe)).toBe(false);
    expect(estEnRetard(d("2026-10-11T00:00:00.000Z"), pourLe)).toBe(true);
    expect(estEnRetard(d("2026-10-20T00:00:00.000Z"), null)).toBe(false);
    expect(estEnRetard(null, pourLe)).toBe(false);
  });
});
