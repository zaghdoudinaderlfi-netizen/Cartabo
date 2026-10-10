import { describe, expect, it } from "vitest";
import { LARGEUR, POINTS_MAX, ZONES_MAX, cheminDeLaFiche, corriger, lireFiche, lireTraits, lireValeurs, lireZones, pagesEnregistrees, zonesRemplies, type Zone } from "../lib/fiches-interactives-regles";

const zone = (plus: Partial<Zone> & { id: string }): Zone => ({ page: 0, type: "champ", x: 100, y: 100, l: 200, h: 40, attendu: "", ...plus });

describe("documents interactifs : lecture de ce que l'enseignant enregistre", () => {
  it("un document a un titre, et au besoin une consigne", () => {
    expect(lireFiche({ titre: "  Carte   de Tunisie ", consigne: " Complète.\r\nPuis colorie. " })).toEqual({ fiche: { titre: "Carte de Tunisie", consigne: "Complète.\nPuis colorie." } });
    expect(lireFiche({ titre: " ", consigne: "" })).toEqual({ erreur: "titreObligatoire" });
    expect(lireFiche({ titre: "a".repeat(121), consigne: "" })).toEqual({ erreur: "titreTropLong" });
    expect(lireFiche({ titre: "T", consigne: "a".repeat(501) })).toEqual({ erreur: "consigneTropLongue" });
    expect(lireFiche({ titre: 3, consigne: "" })).toEqual({ erreur: "formulaire" });
  });

  it("les zones valides sont gardées, arrondies ; la réponse attendue est nettoyée", () => {
    const lecture = lireZones([{ id: "abcd1234", page: 1, type: "champ", x: 10.26, y: 20, l: 200, h: 40, attendu: "  Tunis  |  tunis " }, { id: "zzzz", page: 0, type: "texte", x: 0, y: 0, l: 1000, h: 50 }], 2);
    expect(lecture).toEqual({ zones: [zone({ id: "abcd1234", page: 1, x: 10.3, y: 20, attendu: "Tunis | tunis" }), zone({ id: "zzzz", type: "texte", x: 0, y: 0, l: 1000, h: 50 })] });
  });

  it("toute zone mal formée fait refuser l'ensemble", () => {
    const bonne = { id: "abcd", page: 0, type: "case", x: 10, y: 10, l: 40, h: 40 };
    const refus = { erreur: "zonesInvalides" };
    for (const mauvaise of [
      { ...bonne, id: "A B" },
      { ...bonne, id: "<script>" },
      { ...bonne, page: 1 }, // page qui n'existe pas
      { ...bonne, page: -1 },
      { ...bonne, type: "script" },
      { ...bonne, x: -5 },
      { ...bonne, x: 990, l: 40 }, // dépasse la page
      { ...bonne, l: 2 },
      { ...bonne, y: Number.NaN },
      { ...bonne, h: "40" },
      { ...bonne, attendu: 4 },
      null,
      "zone",
    ]) expect(lireZones([bonne, mauvaise], 1)).toEqual(refus);
    expect(lireZones([bonne, { ...bonne }], 1)).toEqual(refus); // identifiant en double
    expect(lireZones("zones", 1)).toEqual(refus);
    expect(lireZones(Array.from({ length: ZONES_MAX + 1 }, (_, i) => ({ ...bonne, id: `z${String(i).padStart(4, "0")}` })), 1)).toEqual(refus);
    expect(lireZones([], 1)).toEqual({ zones: [] });
  });

  it("un point ne se relie qu'à un autre point du document", () => {
    const p = (id: string, attendu: string) => ({ id, page: 0, type: "point", x: 10, y: 10, l: 30, h: 30, attendu });
    const lecture = lireZones([p("aaaa", "bbbb"), p("bbbb", "bbbb"), p("cccc", "zzzz"), { ...p("dddd", ""), type: "champ", attendu: "aaaa" }], 1);
    expect("zones" in lecture && lecture.zones.map((z) => z.attendu)).toEqual(["bbbb", "", "", "aaaa"]);
  });
});

describe("documents interactifs : ce que l'élève saisit", () => {
  const zones = [zone({ id: "champ" }), zone({ id: "texte", type: "texte" }), zone({ id: "case", type: "case" }), zone({ id: "coul", type: "couleur" }), zone({ id: "pta", type: "point" }), zone({ id: "ptb", type: "point" }), zone({ id: "ptc", type: "point" })];

  it("chaque valeur est gardée si elle correspond à sa zone", () => {
    const lues = lireValeurs({ champs: { champ: "  Tunis  ", texte: "Ligne 1\r\nLigne 2", case: true, coul: "bleu" }, liens: [["ptb", "pta"]], traits: [{ p: 0, c: "rouge", pts: [1, 2, 3.6, 4] }] }, zones, 1);
    expect(lues).toEqual({ champs: { champ: "Tunis", texte: "Ligne 1\nLigne 2", case: true, coul: "bleu" }, liens: [["pta", "ptb"]], traits: [{ p: 0, c: "rouge", pts: [1, 2, 4, 4] }] });
    expect(zonesRemplies(lues)).toBe(6);
  });

  it("tout ce qui ne correspond à rien est écarté, sans erreur", () => {
    const lues = lireValeurs(
      {
        champs: { champ: 12, texte: "   ", case: "oui", coul: "fuchsia", inconnue: "x", pta: "x", __proto__: { champ: "piégé" } },
        liens: [["pta", "pta"], ["pta", "champ"], ["pta", "zzz"], ["pta", "ptb"], ["ptb", "pta"], "pta-ptb", ["pta"]],
        traits: [{ p: 3, c: "rouge", pts: [1, 2, 3, 4] }, { p: 0, c: "fuchsia", pts: [1, 2, 3, 4] }, { p: 0, c: "noir", pts: [1, 2] }, { p: 0, c: "noir", pts: "1,2,3,4" }, null],
      },
      zones,
      1
    );
    expect(lues).toEqual({ champs: {}, liens: [["pta", "ptb"]], traits: [] });
    for (const envoi of [null, undefined, "x", 4, []]) expect(lireValeurs(envoi, zones, 1)).toEqual({ champs: {}, liens: [], traits: [] });
    expect(lireValeurs({ champs: { champ: "a".repeat(500), texte: "b".repeat(5000) } }, zones, 1).champs).toEqual({ champ: "a".repeat(200), texte: "b".repeat(2000) });
  });

  it("les traits au crayon sont bornés", () => {
    const long = Array.from({ length: POINTS_MAX * 2 + 400 }, (_, i) => i % LARGEUR);
    const traits = lireTraits([{ p: 0, c: "bleu", pts: long }, { p: 0, c: "bleu", pts: [1, 2, 3, 4] }], 1);
    expect(traits).toHaveLength(1);
    expect(traits[0].pts.length).toBe(POINTS_MAX * 2);
  });

  it("correction automatique : seules les zones qui ont une réponse attendue comptent", () => {
    const corrigees = [
      zone({ id: "ville", attendu: "Tunis | تونس" }),
      zone({ id: "nombre", attendu: "3,5" }),
      zone({ id: "libre" }),
      zone({ id: "vrai", type: "case", attendu: "oui" }),
      zone({ id: "faux", type: "case", attendu: "non" }),
      zone({ id: "mer", type: "couleur", attendu: "bleu" }),
      zone({ id: "pta", type: "point", attendu: "ptb" }),
      zone({ id: "ptb", type: "point" }),
      zone({ id: "redac", type: "texte" }),
    ];
    const juste = lireValeurs({ champs: { ville: "  TUNIS ", nombre: "3.5", libre: "n'importe", vrai: true, mer: "bleu" }, liens: [["ptb", "pta"]] }, corrigees, 1);
    expect(corriger(corrigees, juste)).toEqual({ justes: 6, total: 6, parZone: { ville: true, nombre: true, vrai: true, faux: true, mer: true, pta: true } });
    expect(corriger(corrigees, lireValeurs({ champs: { ville: "تونس" } }, corrigees, 1)).parZone.ville).toBe(true);
    const faux = lireValeurs({ champs: { ville: "Sfax", faux: true, mer: "vert" } }, corrigees, 1);
    expect(corriger(corrigees, faux)).toEqual({ justes: 0, total: 6, parZone: { ville: false, nombre: false, vrai: false, faux: false, mer: false, pta: false } });
    expect(corriger([zone({ id: "libre" })], juste)).toEqual({ justes: 0, total: 0, parZone: {} });
  });
});

describe("documents interactifs : stockage", () => {
  it("une image de page ne se range que dans le dossier de son document", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    expect(cheminDeLaFiche(`ecole/fiches/f1/${id}.webp`, "ecole", "f1")).toBe(true);
    for (const chemin of [`ecole/fiches/f2/${id}.webp`, `autre/fiches/f1/${id}.webp`, `ecole/fiches/f1/../f2/${id}.webp`, `ecole/fiches/f1/${id}.png`, `ecole/fiches/f1/${id}.webp/x`, `ecole/fiches/f1/x.webp`, 12, null]) expect(cheminDeLaFiche(chemin, "ecole", "f1")).toBe(false);
    expect(pagesEnregistrees([{ chemin: "a", largeur: 10, hauteur: 20 }, { chemin: "b", largeur: 0, hauteur: 20 }, "x", null])).toEqual([{ chemin: "a", largeur: 10, hauteur: 20 }]);
    expect(pagesEnregistrees("pages")).toEqual([]);
  });
});
