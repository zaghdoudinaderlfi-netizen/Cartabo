import { describe, expect, it } from "vitest";
import {
  IMPORT_MAX_LIGNES,
  analyserImport,
  baseIdentifiant,
  decouperTexte,
  estRoleEtablissement,
  genererIdentifiants,
  nettoyerEmail,
} from "../lib/comptes-regles";

describe("rôles gérés par la direction", () => {
  it("jamais le super-admin, ni une valeur inconnue", () => {
    expect(estRoleEtablissement("ELEVE")).toBe(true);
    expect(estRoleEtablissement("DIRECTION")).toBe(true);
    for (const valeur of ["SUPER_ADMIN", "PROF", "", null, 3]) expect(estRoleEtablissement(valeur)).toBe(false);
  });
});

describe("email", () => {
  it("nettoie, accepte le vide, refuse l'invalide", () => {
    expect(nettoyerEmail("  Leila@Ecole.TN ")).toBe("leila@ecole.tn");
    expect(nettoyerEmail("")).toBeNull();
    expect(nettoyerEmail(null)).toBeNull();
    for (const valeur of ["leila", "a@b", "a b@c.tn", 12, `${"x".repeat(120)}@c.tn`]) expect(nettoyerEmail(valeur)).toBeUndefined();
  });
});

describe("identifiants", () => {
  it("première lettre du prénom + nom, sans accent ni espace", () => {
    expect(baseIdentifiant({ nom: "Ben Salah", prenom: "Leïla" }, "eleve")).toBe("lbensalah");
    expect(baseIdentifiant({ nom: "Gharbi", prenom: null }, "eleve")).toBe("gharbi");
    expect(baseIdentifiant({ nom: "O'Neil-Trabelsi", prenom: "Élodie" }, "eleve")).toBe("eoneiltrabelsi");
  });

  it("un nom en arabe retombe sur la base de repli", () => {
    expect(baseIdentifiant({ nom: "المنصوري", prenom: "ياسين" }, "eleve")).toBe("eleve");
  });

  it("numérote les doublons, y compris au sein de la même liste", () => {
    const personnes = [
      { nom: "Mansouri", prenom: "Yassine" },
      { nom: "Mansouri", prenom: "Youssef" },
      { nom: "Mansouri", prenom: "Yasmine" },
      { nom: "المنصوري", prenom: "ياسين" },
      { nom: "الطرابلسي", prenom: "كريم" },
    ];
    expect(genererIdentifiants(personnes, ["ymansouri2"], "eleve")).toEqual(["ymansouri", "ymansouri3", "ymansouri4", "eleve", "eleve2"]);
  });
});

describe("import d'une liste d'élèves", () => {
  it("lit Nom et Prénom dans n'importe quel ordre, avec les colonnes arabes en option", () => {
    const analyse = analyserImport([
      ["Prénom", "NOM", "Nom arabe", "Prénom arabe"],
      ["", "", "", ""],
      [" Yassine ", "Mansouri", "المنصوري", "ياسين"],
      ["Sarra", "Ben  Ali", "", ""],
    ]);
    expect(analyse).toEqual({
      ok: true,
      lignes: [
        { nom: "Mansouri", prenom: "Yassine", nomAr: "المنصوري", prenomAr: "ياسين" },
        { nom: "Ben Ali", prenom: "Sarra", nomAr: null, prenomAr: null },
      ],
    });
  });

  it("accepte des en-têtes arabes", () => {
    expect(analyserImport([["اللقب", "الاسم"], ["المنصوري", "ياسين"]])).toEqual({
      ok: true,
      lignes: [{ nom: "المنصوري", prenom: "ياسين", nomAr: null, prenomAr: null }],
    });
  });

  it("refuse un fichier vide, sans en-têtes, incomplet ou trop long", () => {
    expect(analyserImport([])).toEqual({ ok: false, erreur: "importVide" });
    expect(analyserImport([["Nom", "Prénom"]])).toEqual({ ok: false, erreur: "importVide" });
    expect(analyserImport([["Élève", "Classe"], ["Yassine Mansouri", "7 B 1"]])).toEqual({ ok: false, erreur: "importColonnes" });
    // Le numéro est celui de la ligne du fichier, en-tête et lignes vides comprises.
    expect(analyserImport([["Nom", "Prénom"], ["Mansouri", "Yassine"], [], ["Ben Ali", ""]])).toEqual({ ok: false, erreur: "nomObligatoire", ligne: 4 });
    expect(analyserImport([["Nom", "Prénom"], ["x".repeat(81), "Yassine"]])).toEqual({ ok: false, erreur: "nomTropLong", ligne: 2 });
    const trop = Array.from({ length: IMPORT_MAX_LIGNES + 1 }, (_, i) => ["Nom", `P${i}`]);
    expect(analyserImport([["Nom", "Prénom"], ...trop])).toEqual({ ok: false, erreur: "importTropLong" });
  });

  it("découpe un texte collé selon son séparateur", () => {
    expect(decouperTexte("Nom;Prénom\nMansouri;Yassine")).toEqual([["Nom", "Prénom"], ["Mansouri", "Yassine"]]);
    expect(decouperTexte("Nom\tPrénom\r\nBen Ali\tSarra")).toEqual([["Nom", "Prénom"], ["Ben Ali", "Sarra"]]);
    expect(decouperTexte("Nom,Prénom\nMansouri,Yassine")[1]).toEqual(["Mansouri", "Yassine"]);
  });
});
