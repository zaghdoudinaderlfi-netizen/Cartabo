import { describe, expect, it } from "vitest";
import { lireAbonnement, lireIdentite, lireNotes, lireNouvelEtablissement, parEtablissement, pourcentage } from "../lib/plateforme-regles";

const formulaire = {
  nom: " Collège  Ibn Khaldoun ",
  nomAr: "إعدادية ابن خلدون",
  ville: "Sfax",
  pays: "",
  langueDefaut: "AR",
  type: "COLLEGE",
  anneeDebut: "2026-09-15",
  anneeFin: "2027-06-30",
  formule: "GESTION",
  abonnementStatut: "ESSAI",
  abonnementFinLe: "2026-11-30",
  nbElevesPrevu: "400",
  prenomDirection: "Hatem",
  nomDirection: "Jlassi",
  email: " Hatem@Exemple.TN ",
};

describe("console : assistant de création d'un établissement", () => {
  it("lit un formulaire complet", () => {
    const r = lireNouvelEtablissement(formulaire);
    expect(r).toEqual({
      ok: true,
      etablissement: {
        nom: "Collège Ibn Khaldoun",
        nomAr: "إعدادية ابن خلدون",
        ville: "Sfax",
        pays: "Tunisie",
        langueDefaut: "AR",
        type: "COLLEGE",
        annee: { dateDebut: new Date("2026-09-15T00:00:00.000Z"), dateFin: new Date("2027-06-30T00:00:00.000Z") },
        formule: "GESTION",
        abonnementStatut: "ESSAI",
        abonnementFinLe: new Date("2026-11-30T00:00:00.000Z"),
        nbElevesPrevu: 400,
        direction: { nom: "Jlassi", prenom: "Hatem", email: "hatem@exemple.tn" },
      },
    });
  });

  it("l'année scolaire, la date de fin et le nombre d'élèves sont facultatifs", () => {
    const r = lireNouvelEtablissement({ ...formulaire, anneeDebut: "", anneeFin: "", abonnementFinLe: "", nbElevesPrevu: "" });
    expect(r.ok && r.etablissement).toMatchObject({ annee: null, abonnementFinLe: null, nbElevesPrevu: null });
  });

  it("refuse chaque champ invalide avec son code d'erreur", () => {
    const cas: [Record<string, unknown>, string][] = [
      [{ nom: "" }, "nomObligatoire"],
      [{ ville: " " }, "nomObligatoire"],
      [{ langueDefaut: "EN" }, "langueInvalide"],
      [{ type: "UNIVERSITE" }, "typeInvalide"],
      [{ formule: "GRATUIT" }, "formuleInvalide"],
      [{ abonnementStatut: "RESILIE" }, "statutInvalide"],
      [{ abonnementFinLe: "30/11/2026" }, "dateInvalide"],
      [{ nbElevesPrevu: "-5" }, "nbElevesInvalide"],
      [{ anneeFin: "" }, "anneeInvalide"],
      [{ anneeDebut: "2027-06-30", anneeFin: "2026-09-15" }, "anneeInvalide"],
      [{ nomDirection: "" }, "nomObligatoire"],
      [{ email: "hatem" }, "emailInvalide"],
      [{ email: "" }, "emailInvalide"],
    ];
    for (const [champ, erreur] of cas) expect(lireNouvelEtablissement({ ...formulaire, ...champ })).toEqual({ ok: false, erreur });
  });

  it("lit la fiche et l'abonnement séparément (fiche d'un établissement)", () => {
    expect(lireIdentite(formulaire)).toMatchObject({ ok: true, nom: "Collège Ibn Khaldoun", pays: "Tunisie" });
    expect(lireAbonnement({ formule: "GESTION_AVANCEE", abonnementStatut: "SUSPENDU" })).toEqual({
      ok: true,
      formule: "GESTION_AVANCEE",
      abonnementStatut: "SUSPENDU",
      abonnementFinLe: null,
      nbElevesPrevu: null,
    });
  });

  it("notes internes : vides acceptées, trop longues refusées", () => {
    expect(lireNotes("  ")).toEqual({ ok: true, notes: null });
    expect(lireNotes(" rappeler jeudi ")).toEqual({ ok: true, notes: "rappeler jeudi" });
    expect(lireNotes("x".repeat(2001))).toEqual({ ok: false, erreur: "notesTropLongues" });
  });
});

describe("statistiques par établissement", () => {
  it("un pourcentage est entier, borné, et nul quand il n'y a personne", () => {
    expect(pourcentage(2, 5)).toBe(40);
    expect(pourcentage(1, 3)).toBe(33);
    expect(pourcentage(0, 10)).toBe(0);
    expect(pourcentage(3, 0)).toBe(0);
    expect(pourcentage(12, 10)).toBe(100);
  });

  it("les comptages se rangent par établissement, en additionnant les lignes d'un même établissement", () => {
    const table = parEtablissement(
      [
        { etablissementId: "a", n: 2 },
        { etablissementId: "a", n: 3 },
        { etablissementId: "b", n: 1 },
        { etablissementId: null, n: 9 },
      ],
      (l) => l.n
    );
    expect([...table]).toEqual([["a", 5], ["b", 1]]);
  });
});
