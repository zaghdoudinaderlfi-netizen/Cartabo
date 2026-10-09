import { describe, expect, it } from "vitest";
import { CHAMP_PIEGE, estPiege, estStatutDemande, validerDemande } from "../lib/demandes-regles";

const valide = {
  nomEtablissement: "  École   Les Jasmins ",
  type: "ECOLE",
  ville: "Sousse",
  nbEleves: "320",
  contactNom: "Amel Trabelsi",
  contactFonction: "Directrice",
  telephone: "+216 73 123 456",
  email: " Amel@Exemple.TN ",
  message: "Bonjour",
};

describe("demande de démonstration : contrôle du formulaire", () => {
  it("accepte une demande complète et la nettoie", () => {
    const r = validerDemande(valide);
    expect(r).toEqual({
      ok: true,
      demande: { ...valide, nomEtablissement: "École Les Jasmins", nbEleves: 320, email: "amel@exemple.tn" },
    });
  });

  it("accepte une demande sans nombre d'élèves, sans fonction et sans message", () => {
    const r = validerDemande({ ...valide, nbEleves: "", contactFonction: "", message: "" });
    expect(r.ok && r.demande).toMatchObject({ nbEleves: null, contactFonction: null, message: null });
  });

  it("refuse chaque champ obligatoire manquant ou invalide", () => {
    const cas: [Partial<Record<keyof typeof valide, unknown>>, string][] = [
      [{ nomEtablissement: " " }, "etablissementObligatoire"],
      [{ type: "UNIVERSITE" }, "typeInvalide"],
      [{ ville: "" }, "villeObligatoire"],
      [{ contactNom: "" }, "contactObligatoire"],
      [{ nbEleves: "beaucoup" }, "nbElevesInvalide"],
      [{ nbEleves: "0" }, "nbElevesInvalide"],
      [{ telephone: "12" }, "telephoneInvalide"],
      [{ telephone: "appelez-moi" }, "telephoneInvalide"],
      [{ email: "amel@exemple" }, "emailInvalide"],
      [{ message: "x".repeat(2001) }, "tropLong"],
      [{ ville: "x".repeat(121) }, "tropLong"],
    ];
    for (const [champ, erreur] of cas) expect(validerDemande({ ...valide, ...champ })).toEqual({ ok: false, erreur });
  });

  it("reconnaît le champ piège rempli par un robot", () => {
    expect(estPiege(valide)).toBe(false);
    expect(estPiege({ ...valide, [CHAMP_PIEGE]: "" })).toBe(false);
    expect(estPiege({ ...valide, [CHAMP_PIEGE]: "https://spam.example" })).toBe(true);
  });

  it("ne connaît que les cinq statuts de suivi", () => {
    expect(estStatutDemande("DEMO_FAITE")).toBe(true);
    expect(estStatutDemande("ARCHIVEE")).toBe(false);
  });
});
