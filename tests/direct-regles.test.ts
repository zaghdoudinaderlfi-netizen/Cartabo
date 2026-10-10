import { describe, expect, it } from "vitest";
import { DUREE_MAX_COURS_MS, SEUIL_EN_LIGNE_MS, coursEnCours, filtreEnCours, mainApres, rangerLeCours } from "../lib/direct-regles";

const maintenant = new Date(Date.UTC(2026, 9, 10, 9, 0, 0));
const ilYA = (ms: number) => new Date(maintenant.getTime() - ms);

describe("cours en direct : début et fin", () => {
  it("est en cours tant qu'il n'est pas terminé et que sa durée maximale n'est pas dépassée", () => {
    expect(coursEnCours({ ouvertLe: ilYA(60_000), fermeLe: null }, maintenant)).toBe(true);
    expect(coursEnCours({ ouvertLe: ilYA(60_000), fermeLe: ilYA(1_000) }, maintenant)).toBe(false);
    expect(coursEnCours({ ouvertLe: ilYA(DUREE_MAX_COURS_MS - 1), fermeLe: null }, maintenant)).toBe(true);
    expect(coursEnCours({ ouvertLe: ilYA(DUREE_MAX_COURS_MS), fermeLe: null }, maintenant)).toBe(false);
  });

  it("le critère de lecture en base dit la même chose", () => {
    const filtre = filtreEnCours(maintenant);
    expect(filtre.fermeLe).toBeNull();
    expect(filtre.ouvertLe.gt).toEqual(ilYA(DUREE_MAX_COURS_MS));
  });
});

describe("cours en direct : présences et mains levées", () => {
  const presence = (eleveId: string, vuIlYA: number, mainIlYA: number | null = null) => ({ eleveId, vuLe: ilYA(vuIlYA), mainLeveeLe: mainIlYA === null ? null : ilYA(mainIlYA) });

  it("distingue l'élève en ligne de celui qui a rejoint puis ne répond plus ; l'absent n'y figure pas", () => {
    const { presences } = rangerLeCours(["a", "b", "c"], [presence("a", 10_000), presence("b", SEUIL_EN_LIGNE_MS)], maintenant);
    expect(presences).toEqual({ a: "enLigne", b: "rejoint" });
  });

  it("range les mains dans l'ordre où elles ont été levées, même si la page de l'élève ne répond plus", () => {
    const { mains } = rangerLeCours(
      ["a", "b", "c", "d"],
      [presence("a", 5_000, 20_000), presence("b", 10 * 60_000, 90_000), presence("c", 5_000), presence("d", 5_000, 45_000)],
      maintenant
    );
    expect(mains).toEqual(["b", "d", "a"]);
  });

  it("ignore un élève qui n'est plus dans la classe", () => {
    expect(rangerLeCours(["a"], [presence("a", 1_000), presence("parti", 1_000, 5_000)], maintenant)).toEqual({ presences: { a: "enLigne" }, mains: [] });
  });

  it("une main déjà levée garde son heure ; un simple signe de vie ne la change pas", () => {
    const levee = ilYA(30_000);
    expect(mainApres(null, true, maintenant)).toEqual(maintenant);
    expect(mainApres(levee, true, maintenant)).toEqual(levee);
    expect(mainApres(levee, undefined, maintenant)).toEqual(levee);
    expect(mainApres(null, undefined, maintenant)).toBeNull();
    expect(mainApres(levee, false, maintenant)).toBeNull();
  });
});
