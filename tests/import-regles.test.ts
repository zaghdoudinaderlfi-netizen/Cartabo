import { describe, expect, it } from "vitest";
import { MAX_LIGNES, analyserEleves, analyserEnseignants, analyserParents, normaliser } from "../lib/import-regles";

describe("import d'une liste d'élèves", () => {
  it("lit Nom et Prénom dans n'importe quel ordre, avec les colonnes arabes en option", () => {
    const analyse = analyserEleves([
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

  it("accepte des en-têtes arabes, et « Nom de l'élève »", () => {
    expect(analyserEleves([["اللقب", "الاسم"], ["المنصوري", "ياسين"]])).toEqual({
      ok: true,
      lignes: [{ nom: "المنصوري", prenom: "ياسين", nomAr: null, prenomAr: null }],
    });
    expect(analyserEleves([["Nom de l'élève", "Prénom de l'élève"], ["Mansouri", "Yassine"]]).ok).toBe(true);
  });

  it("refuse un fichier vide, sans en-têtes ou trop long", () => {
    expect(analyserEleves([])).toEqual({ ok: false, erreur: "importVide", lignesEnErreur: [] });
    expect(analyserEleves([["Nom", "Prénom"]])).toEqual({ ok: false, erreur: "importVide", lignesEnErreur: [] });
    expect(analyserEleves([["Élève", "Classe"], ["Yassine Mansouri", "7 B 1"]])).toEqual({ ok: false, erreur: "importColonnes", lignesEnErreur: [] });
    const trop = Array.from({ length: MAX_LIGNES.eleves + 1 }, (_, i) => ["Nom", `P${i}`]);
    expect(analyserEleves([["Nom", "Prénom"], ...trop])).toEqual({ ok: false, erreur: "importTropLong", lignesEnErreur: [] });
  });

  it("rapporte TOUTES les lignes en erreur, avec leur numéro dans le fichier", () => {
    // Le numéro compte l'en-tête et les lignes vides.
    const analyse = analyserEleves([["Nom", "Prénom"], ["Mansouri", "Yassine"], [], ["Ben Ali", ""], ["x".repeat(81), "Lina"], ["", "Rayen"]]);
    expect(analyse).toEqual({
      ok: false,
      lignesEnErreur: [
        { ligne: 4, erreur: "nomObligatoire" },
        { ligne: 5, erreur: "nomTropLong" },
        { ligne: 6, erreur: "nomObligatoire" },
      ],
    });
  });
});

describe("import des professeurs", () => {
  const connus = {
    classes: [{ id: "c1", nom: "7 B 1" }, { id: "c2", nom: "7 B 2" }],
    matieres: [
      { id: "m1", code: "MATHS", nom: "Mathématiques", nomAr: "الرياضيات" },
      { id: "m2", code: "PHYS", nom: "Physique", nomAr: "الفيزياء" },
    ],
  };
  const entetes = ["Nom", "Prénom", "Nom arabe", "Prénom arabe", "Email", "Classes et matières"];

  it("lit les professeurs et leurs classes et matières, sans tenir compte des accents ni de la casse", () => {
    const analyse = analyserEnseignants(
      [
        entetes,
        ["Gharbi", "Sonia", "الغربي", "سنية", " Sonia.Gharbi@Exemple.TN ", "7 B 1 : Mathématiques ; 7b2 : mathematiques, PHYS"],
        ["Trabelsi", "Karim", "", "", "", ""],
        ["Jlassi", "Hatem", "", "", "", "7 B 1 : الرياضيات ؛ 7 B 1 : MATHS"],
      ],
      connus
    );
    expect(analyse).toEqual({
      ok: true,
      lignes: [
        {
          nom: "Gharbi",
          prenom: "Sonia",
          nomAr: "الغربي",
          prenomAr: "سنية",
          email: "sonia.gharbi@exemple.tn",
          affectations: [
            { classeId: "c1", matiereId: "m1" },
            { classeId: "c2", matiereId: "m1" },
            { classeId: "c2", matiereId: "m2" },
          ],
        },
        { nom: "Trabelsi", prenom: "Karim", nomAr: null, prenomAr: null, email: null, affectations: [] },
        // La même affectation écrite deux fois ne compte qu'une fois.
        { nom: "Jlassi", prenom: "Hatem", nomAr: null, prenomAr: null, email: null, affectations: [{ classeId: "c1", matiereId: "m1" }] },
      ],
    });
  });

  it("accepte le modèle arabe", () => {
    const analyse = analyserEnseignants([["اللقب", "الاسم", "البريد الإلكتروني", "الأقسام والمواد"], ["الغربي", "سنية", "", "7 B 1 : الرياضيات، الفيزياء"]], connus);
    expect(analyse.ok && analyse.lignes[0]).toMatchObject({ nom: "الغربي", prenom: "سنية", affectations: [{ classeId: "c1", matiereId: "m1" }, { classeId: "c1", matiereId: "m2" }] });
  });

  it("rapporte chaque ligne en erreur avec la valeur fautive, et ne garde rien", () => {
    const analyse = analyserEnseignants(
      [
        entetes,
        ["Gharbi", "Sonia", "", "", "sonia@exemple.tn", "7 B 1 : Mathématiques"],
        ["", "Karim", "", "", "", ""],
        ["Jlassi", "Hatem", "", "", "hatem(at)exemple.tn", ""],
        ["Ayari", "Farah", "", "", "sonia@exemple.tn", ""],
        ["Mejri", "Lina", "", "", "", "9 B 4 : Mathématiques"],
        ["Saidi", "Rayen", "", "", "", "7 B 1 : Latin"],
        ["Ben Ali", "Sarra", "", "", "", "7 B 1 Mathématiques"],
        ["Mansouri", "Yassine", "", "", "pris@exemple.tn", ""],
      ],
      { ...connus, emailsPris: ["pris@exemple.tn"] }
    );
    expect(analyse).toEqual({
      ok: false,
      lignesEnErreur: [
        { ligne: 3, erreur: "nomObligatoire" },
        { ligne: 4, erreur: "emailInvalide", valeur: "hatem(at)exemple.tn" },
        { ligne: 5, erreur: "emailEnDouble", valeur: "sonia@exemple.tn" },
        { ligne: 6, erreur: "classeInconnue", valeur: "9 B 4" },
        { ligne: 7, erreur: "matiereInconnue", valeur: "Latin" },
        { ligne: 8, erreur: "affectationIllisible", valeur: "7 B 1 Mathématiques" },
        { ligne: 9, erreur: "emailUtilise", valeur: "pris@exemple.tn" },
      ],
    });
  });

  it("refuse un fichier sans colonnes Nom et Prénom", () => {
    expect(analyserEnseignants([["Professeur", "Email"], ["Sonia Gharbi", ""]], connus)).toEqual({ ok: false, erreur: "importColonnes", lignesEnErreur: [] });
  });
});

describe("import des parents", () => {
  const eleves = [
    { id: "e1", identifiant: "ymansouri", email: null, nom: "Mansouri", prenom: "Yassine", classe: "7 B 1" },
    { id: "e2", identifiant: "lmansouri", email: null, nom: "Mansouri", prenom: "Lina", classe: "8 B 1" },
    { id: "e3", identifiant: null, email: "sarra@exemple.tn", nom: "Ben Ali", prenom: "Sarra", classe: "7 B 1" },
    { id: "e4", identifiant: "rsaidi", email: null, nom: "Saidi", prenom: "Rayen", classe: "7 B 1" },
    { id: "e5", identifiant: "rsaidi2", email: null, nom: "Saïdi", prenom: "Rayen", classe: "7 B 1" },
  ];
  const entetes = ["Nom", "Prénom", "Email", "Lien", "Identifiant de l'élève", "Classe", "Nom de l'élève", "Prénom de l'élève"];

  it("relie chaque parent à ses enfants, par identifiant ou par classe, nom et prénom", () => {
    const analyse = analyserParents(
      [
        entetes,
        ["Mansouri", "Hedi", "Hedi@Exemple.tn", "père", "ymansouri ; LMANSOURI", "", "", ""],
        ["Ben Ali", "Leila", "", "mère", "", "7 b 1", "ben ali", "SARRA"],
        ["Ben Ali", "", "", "", "sarra@exemple.tn", "", "", ""],
      ],
      { eleves }
    );
    expect(analyse).toEqual({
      ok: true,
      lignes: [
        { nom: "Mansouri", prenom: "Hedi", nomAr: null, prenomAr: null, email: "hedi@exemple.tn", lien: "père", eleveIds: ["e1", "e2"] },
        { nom: "Ben Ali", prenom: "Leila", nomAr: null, prenomAr: null, email: null, lien: "mère", eleveIds: ["e3"] },
        { nom: "Ben Ali", prenom: null, nomAr: null, prenomAr: null, email: null, lien: null, eleveIds: ["e3"] },
      ],
    });
  });

  it("deux lignes avec la même adresse décrivent le même parent : ses enfants s'ajoutent", () => {
    const analyse = analyserParents(
      [entetes, ["Mansouri", "Hedi", "hedi@exemple.tn", "père", "ymansouri", "", "", ""], ["Mansouri", "Hedi", "HEDI@exemple.tn", "père", "lmansouri", "", "", ""]],
      { eleves }
    );
    expect(analyse.ok && analyse.lignes).toHaveLength(1);
    expect(analyse.ok && analyse.lignes[0].eleveIds).toEqual(["e1", "e2"]);
  });

  it("le nom du parent n'est jamais pris dans les colonnes « de l'élève »", () => {
    const analyse = analyserParents([["Nom de l'élève", "Prénom de l'élève", "Classe", "Nom", "Prénom"], ["Mansouri", "Yassine", "7 B 1", "Trabelsi", "Amel"]], { eleves });
    expect(analyse.ok && analyse.lignes[0]).toMatchObject({ nom: "Trabelsi", prenom: "Amel", eleveIds: ["e1"] });
  });

  it("accepte le modèle arabe", () => {
    const analyse = analyserParents(
      [["اللقب", "الاسم", "البريد الإلكتروني", "صلة القرابة", "معرّف التلميذ", "القسم", "لقب التلميذ", "اسم التلميذ"], ["المنصوري", "الهادي", "", "الأب", "ymansouri", "", "", ""]],
      { eleves }
    );
    expect(analyse.ok && analyse.lignes[0]).toMatchObject({ nom: "المنصوري", prenom: "الهادي", lien: "الأب", eleveIds: ["e1"] });
  });

  it("rapporte chaque ligne en erreur : élève inconnu, ambigu, manquant, adresse invalide ou déjà prise", () => {
    const analyse = analyserParents(
      [
        entetes,
        ["Mansouri", "Hedi", "", "", "ymansouri", "", "", ""],
        ["Inconnu", "A", "", "", "zzz", "", "", ""],
        ["Saidi", "Mounir", "", "", "", "7 B 1", "Saidi", "Rayen"],
        ["Sans", "Enfant", "", "", "", "", "", ""],
        ["Autre", "Classe", "", "", "", "9 B 9", "Mansouri", "Yassine"],
        ["", "Prénom seul", "", "", "ymansouri", "", "", ""],
        ["Mail", "Faux", "pas-une-adresse", "", "ymansouri", "", "", ""],
        ["Mail", "Pris", "pris@exemple.tn", "", "ymansouri", "", "", ""],
      ],
      { eleves, emailsPris: ["pris@exemple.tn"] }
    );
    expect(analyse).toEqual({
      ok: false,
      lignesEnErreur: [
        { ligne: 3, erreur: "eleveInconnu", valeur: "zzz" },
        { ligne: 4, erreur: "eleveAmbigu", valeur: "Rayen Saidi (7 B 1)" },
        { ligne: 5, erreur: "eleveManquant" },
        { ligne: 6, erreur: "eleveInconnu", valeur: "Yassine Mansouri (9 B 9)" },
        { ligne: 7, erreur: "nomObligatoire" },
        { ligne: 8, erreur: "emailInvalide", valeur: "pas-une-adresse" },
        { ligne: 9, erreur: "emailUtilise", valeur: "pris@exemple.tn" },
      ],
    });
  });

  it("refuse un fichier qui ne désigne pas les élèves", () => {
    expect(analyserParents([["Nom", "Prénom", "Email"], ["Mansouri", "Hedi", ""]], { eleves })).toEqual({ ok: false, erreur: "importColonnes", lignesEnErreur: [] });
  });
});

describe("comparaison souple des noms", () => {
  it("ignore accents, casse, espaces et voyelles brèves arabes", () => {
    expect(normaliser(" Mathématiques ")).toBe(normaliser("MATHEMATIQUES"));
    expect(normaliser("7 B 1")).toBe("7b1");
    expect(normaliser("معرّف")).toBe(normaliser("معرف"));
  });
});
