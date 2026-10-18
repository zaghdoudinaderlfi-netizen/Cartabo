import { describe, expect, it } from "vitest";
import { lireContenu, lirePreferencesLecture, outilActif, schemaContenu, schemaReglagesDevoir } from "../lib/studio/types";

const bloc = (id: string, type = "texte") => ({ id, type, version: 1, props: { texte: "Bonjour" } });

describe("studio : types et validation", () => {
  it("un contenu est une liste de blocs valides, sans identifiant en double", () => {
    expect(schemaContenu.safeParse([bloc("a"), bloc("b", "qcm")]).success).toBe(true);
    expect(schemaContenu.safeParse([bloc("a"), bloc("a")]).success).toBe(false);
    expect(schemaContenu.safeParse([{ id: "a", type: "Texte!", version: 1, props: {} }]).success).toBe(false);
    expect(schemaContenu.safeParse([{ id: "a", type: "texte", version: 0, props: {} }]).success).toBe(false);
    expect(schemaContenu.safeParse([{ id: "a", type: "texte", version: 1 }]).success).toBe(false);
  });

  it("un contenu illisible en base devient une liste vide", () => {
    expect(lireContenu(null)).toEqual([]);
    expect(lireContenu("n'importe quoi")).toEqual([]);
    expect(lireContenu([bloc("a")])).toHaveLength(1);
  });

  it("réglages d'un devoir et préférences de lecture", () => {
    expect(schemaReglagesDevoir.safeParse({ tentatives: 2, dureeMinutes: 45 }).success).toBe(true);
    expect(schemaReglagesDevoir.safeParse({ tentatives: 0 }).success).toBe(false);
    expect(lirePreferencesLecture(null)).toEqual({ taille: 0, police: "standard", interligne: false, espacement: false, contraste: false, regle: false, pasAPas: false, barreOuverte: false });
    expect(lirePreferencesLecture({ taille: 2, police: "opendyslexic" })).toMatchObject({ taille: 2, police: "opendyslexic" });
    expect(lirePreferencesLecture({ taille: 9 }).taille).toBe(0);
  });

  it("un outil suit le choix de l'établissement, sinon son réglage par défaut", () => {
    expect(outilActif({ python: false }, "python", true)).toBe(false);
    expect(outilActif({}, "python", true)).toBe(true);
    expect(outilActif({ geogebra: true }, "geogebra", false)).toBe(true);
    expect(outilActif("mauvais", "qcm", true)).toBe(true);
  });
});
