import { describe, expect, it } from "vitest";
import {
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

describe("liste d'élèves collée", () => {
  it("découpe un texte collé selon son séparateur", () => {
    expect(decouperTexte("Nom;Prénom\nMansouri;Yassine")).toEqual([["Nom", "Prénom"], ["Mansouri", "Yassine"]]);
    expect(decouperTexte("Nom\tPrénom\r\nBen Ali\tSarra")).toEqual([["Nom", "Prénom"], ["Ben Ali", "Sarra"]]);
    expect(decouperTexte("Nom,Prénom\nMansouri,Yassine")[1]).toEqual(["Mansouri", "Yassine"]);
  });
});
