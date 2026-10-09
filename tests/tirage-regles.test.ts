import { describe, expect, it } from "vitest";
import { faireGroupes, melanger, tirer } from "../lib/tirage-regles";

/** Hasard rejouable : une suite fixe de valeurs entre 0 et 1. */
function suite(...valeurs: number[]) {
  let i = 0;
  return () => valeurs[i++ % valeurs.length];
}
const eleves = (n: number) => Array.from({ length: n }, (_, i) => `e${i + 1}`);

describe("tirage au sort", () => {
  it("mélange sans perdre ni dupliquer personne, et sans toucher à la liste d'origine", () => {
    const liste = eleves(7);
    const melange = melanger(liste, suite(0.9, 0.1, 0.5, 0.3));
    expect([...melange].sort()).toEqual([...liste].sort());
    expect(liste).toEqual(eleves(7));
    expect(melange).not.toEqual(liste);
  });

  it("ne tire que parmi ceux qui ne sont pas passés, puis plus personne", () => {
    const liste = eleves(3);
    expect(tirer(liste, new Set(["e1", "e3"]), suite(0.99))).toBe("e2");
    expect(tirer(liste, new Set(), suite(0))).toBe("e1");
    expect(tirer(liste, new Set(liste))).toBeNull();
    expect(tirer([], new Set())).toBeNull();
  });
});

describe("groupes", () => {
  it("place chaque élève une seule fois, dans des groupes dont les effectifs diffèrent d'un au plus", () => {
    for (const [n, taille] of [[5, 2], [7, 3], [13, 4], [20, 4], [3, 2], [9, 10]] as const) {
      const groupes = faireGroupes(eleves(n), taille);
      expect(groupes.flat().sort(), `${n} élèves par ${taille}`).toEqual(eleves(n).sort());
      const effectifs = groupes.map((g) => g.length);
      expect(Math.max(...effectifs) - Math.min(...effectifs), `${n} élèves par ${taille}`).toBeLessThanOrEqual(1);
      if (n >= 2) expect(Math.min(...effectifs), `${n} élèves par ${taille}`).toBeGreaterThanOrEqual(Math.min(2, n));
    }
  });

  it("borne la taille demandée et accepte une liste vide", () => {
    expect(faireGroupes([], 3)).toEqual([]);
    expect(faireGroupes(eleves(6), 1)).toHaveLength(3); // 1 devient 2
    expect(faireGroupes(eleves(40), 99)).toHaveLength(4); // 99 devient 10
    expect(faireGroupes(eleves(4), Number.NaN)).toHaveLength(2);
  });
});
