import { describe, expect, it } from "vitest";
import { etapesDemarrage, progression, type Compteurs } from "../lib/demarrage-regles";

const rien: Compteurs = {
  nomAr: false,
  logo: false,
  anneeCourante: false,
  periodes: 0,
  niveaux: 0,
  classes: 0,
  matieres: 0,
  enseignants: 0,
  enseignements: 0,
  eleves: 0,
  parentsLies: 0,
  identifiantsDistribues: false,
};
const etat = (c: Partial<Compteurs>) => progression(etapesDemarrage({ ...rien, ...c }));

describe("liste de démarrage", () => {
  it("sept étapes, aucune faite au départ, la première mise en avant", () => {
    const depart = etat({});
    expect(depart).toMatchObject({ faites: 0, total: 7, pourcent: 0, termine: false });
    expect(depart.suivante?.cle).toBe("fiche");
  });

  it("chaque étape a sa condition", () => {
    const faites = (c: Partial<Compteurs>) => etapesDemarrage({ ...rien, ...c }).filter((e) => e.faite).map((e) => e.cle);
    expect(faites({ nomAr: true })).toEqual([]); // il manque le logo
    expect(faites({ nomAr: true, logo: true })).toEqual(["fiche"]);
    expect(faites({ anneeCourante: true })).toEqual([]); // il manque les trimestres
    expect(faites({ anneeCourante: true, periodes: 3 })).toEqual(["annee"]);
    expect(faites({ niveaux: 4, classes: 2 })).toEqual([]); // il manque les matières
    expect(faites({ niveaux: 4, classes: 2, matieres: 8 })).toEqual(["structure"]);
    expect(faites({ enseignants: 5 })).toEqual([]); // aucun n'est rattaché à une classe
    expect(faites({ enseignants: 5, enseignements: 1 })).toEqual(["enseignants"]);
    expect(faites({ eleves: 1 })).toEqual(["eleves"]);
    expect(faites({ parentsLies: 1 })).toEqual(["parents"]);
    expect(faites({ identifiantsDistribues: true })).toEqual(["identifiants"]);
  });

  it("la prochaine étape est la première qui reste, même si une étape plus loin est déjà faite", () => {
    const e = etat({ nomAr: true, logo: true, eleves: 30 });
    expect(e).toMatchObject({ faites: 2, pourcent: 29 });
    expect(e.suivante?.cle).toBe("annee");
  });

  it("tout fait : terminé, plus de prochaine étape", () => {
    const tout = etat({ nomAr: true, logo: true, anneeCourante: true, periodes: 3, niveaux: 1, classes: 1, matieres: 1, enseignants: 1, enseignements: 1, eleves: 1, parentsLies: 1, identifiantsDistribues: true });
    expect(tout).toMatchObject({ faites: 7, pourcent: 100, termine: true, suivante: null });
  });
});
