import { describe, expect, it } from "vitest";
import { DESTINATAIRES_MAX, cheminDeSesMessages, dossierDesMessages, extrait, formaterQuand, lireFichiersJoints, lireMotif, lireNouvelleDiscussion, lireTexte, peutJoindreUnFichier, peutModerer, repartirEnDiscussions, rolesJoignables } from "../lib/messagerie-regles";

describe("messagerie : qui peut écrire à qui", () => {
  it("un élève n'écrit ni à un élève, ni à un parent, ni à la direction", () => {
    expect([...rolesJoignables("ELEVE")].sort()).toEqual(["ENSEIGNANT", "VIE_SCOLAIRE"]);
  });

  it("un parent écrit aux enseignants, à la vie scolaire et à la direction, pas aux élèves ni aux autres parents", () => {
    expect([...rolesJoignables("PARENT")].sort()).toEqual(["DIRECTION", "ENSEIGNANT", "VIE_SCOLAIRE"]);
  });

  it("le personnel peut joindre tous les rôles de l'établissement ; la plateforme n'a pas de messagerie", () => {
    for (const role of ["ENSEIGNANT", "VIE_SCOLAIRE", "DIRECTION"] as const) expect(rolesJoignables(role)).toHaveLength(5);
    expect(rolesJoignables("SUPER_ADMIN")).toEqual([]);
    for (const role of ["ELEVE", "PARENT", "ENSEIGNANT", "VIE_SCOLAIRE", "DIRECTION"] as const) expect(rolesJoignables(role)).not.toContain("SUPER_ADMIN");
  });

  it("entre membres du personnel, une seule discussion ; avec un élève ou un parent, une par destinataire", () => {
    const d = (id: string, role: string) => ({ id, role });
    expect(repartirEnDiscussions([d("a", "ENSEIGNANT"), d("b", "DIRECTION")])).toEqual([[d("a", "ENSEIGNANT"), d("b", "DIRECTION")]]);
    expect(repartirEnDiscussions([d("a", "ELEVE"), d("b", "ELEVE")])).toEqual([[d("a", "ELEVE")], [d("b", "ELEVE")]]);
    // Un seul élève parmi des collègues suffit à tout séparer.
    expect(repartirEnDiscussions([d("a", "ENSEIGNANT"), d("b", "PARENT"), d("c", "VIE_SCOLAIRE")])).toHaveLength(3);
    expect(repartirEnDiscussions([])).toEqual([]);
  });
});

describe("messagerie : saisie", () => {
  it("un message est nettoyé, non vide et borné", () => {
    expect(lireTexte("  Bonjour,\r\nmerci.  ")).toEqual({ ok: true, texte: "Bonjour,\nmerci." });
    expect(lireTexte("   ")).toEqual({ ok: false, erreur: "texteVide" });
    expect(lireTexte("x".repeat(4001))).toEqual({ ok: false, erreur: "texteTropLong" });
    expect(lireTexte(null)).toEqual({ ok: false, erreur: "formulaire" });
  });

  it("une nouvelle discussion demande un message et des destinataires, sans doublon", () => {
    expect(lireNouvelleDiscussion({ objet: "  Sortie   du 12 ", texte: "Bonjour", destinataires: ["a", "b", "a"] })).toEqual({ ok: true, objet: "Sortie du 12", texte: "Bonjour", destinataireIds: ["a", "b"] });
    expect(lireNouvelleDiscussion({ objet: null, texte: "Bonjour", destinataires: ["a"] })).toMatchObject({ ok: true, objet: "" });
    expect(lireNouvelleDiscussion({ objet: "", texte: "Bonjour", destinataires: [] })).toEqual({ ok: false, erreur: "aucunDestinataire" });
    expect(lireNouvelleDiscussion({ objet: "", texte: "", destinataires: ["a"] })).toEqual({ ok: false, erreur: "texteVide" });
    expect(lireNouvelleDiscussion({ objet: "x".repeat(121), texte: "Bonjour", destinataires: ["a"] })).toEqual({ ok: false, erreur: "objetTropLong" });
    expect(lireNouvelleDiscussion({ objet: "", texte: "Bonjour", destinataires: ["a", 3] })).toEqual({ ok: false, erreur: "formulaire" });
    const trop = Array.from({ length: DESTINATAIRES_MAX + 1 }, (_, i) => `u${i}`);
    expect(lireNouvelleDiscussion({ objet: "", texte: "Bonjour", destinataires: trop })).toEqual({ ok: false, erreur: "tropDeDestinataires" });
  });

  it("l'aperçu tient sur une ligne", () => {
    expect(extrait("Bonjour,\n\nmerci  beaucoup")).toBe("Bonjour, merci beaucoup");
    expect(extrait("a".repeat(200), 20)).toHaveLength(20);
    expect(extrait("a".repeat(200), 20).endsWith("…")).toBe(true);
  });

  it("un message du jour montre l'heure de Tunis, un plus ancien sa date", () => {
    const maintenant = new Date("2026-10-10T20:00:00Z");
    expect(formaterQuand("fr", new Date("2026-10-10T13:05:00Z"), maintenant)).toBe("14:05");
    expect(formaterQuand("fr", new Date("2026-10-08T13:05:00Z"), maintenant)).toBe("8 oct.");
    expect(formaterQuand("fr", new Date("2025-12-31T10:00:00Z"), maintenant)).toContain("2025");
    // En arabe, les chiffres restent latins.
    expect(formaterQuand("ar", new Date("2026-10-10T13:05:00Z"), maintenant)).toMatch(/14:05/);
  });
});

describe("messagerie : pièces jointes et signalement", () => {
  it("seuls les enseignants et la direction joignent un fichier", () => {
    expect(peutJoindreUnFichier("ENSEIGNANT")).toBe(true);
    expect(peutJoindreUnFichier("DIRECTION")).toBe(true);
    for (const role of ["ELEVE", "PARENT", "VIE_SCOLAIRE", "SUPER_ADMIN"] as const) expect(peutJoindreUnFichier(role)).toBe(false);
  });

  it("un message sans texte n'est permis qu'avec une pièce jointe", () => {
    expect(lireTexte("  ", { videPermis: true })).toEqual({ ok: true, texte: "" });
    expect(lireTexte("  ")).toEqual({ ok: false, erreur: "texteVide" });
  });

  it("les pièces jointes annoncées vont par paires, trois au plus, sans doublon", () => {
    expect(lireFichiersJoints(["a", "b"], ["A.pdf", "B.pdf"])).toEqual({ ok: true, fichiers: [{ chemin: "a", nom: "A.pdf" }, { chemin: "b", nom: "B.pdf" }] });
    expect(lireFichiersJoints([], [])).toEqual({ ok: true, fichiers: [] });
    expect(lireFichiersJoints(["a"], [])).toEqual({ ok: false, erreur: "formulaire" });
    expect(lireFichiersJoints(["a", "a"], ["A.pdf", "B.pdf"])).toEqual({ ok: false, erreur: "formulaire" });
    expect(lireFichiersJoints(["a", "b", "c", "d"], ["1", "2", "3", "4"])).toEqual({ ok: false, erreur: "fichierTrop" });
  });

  it("un compte ne joint qu'un fichier de son propre dossier", () => {
    const uuid = "123e4567-e89b-42d3-a456-426614174000";
    const ext = ["pdf", "png"];
    expect(cheminDeSesMessages(`${dossierDesMessages("etab", "prof")}${uuid}.pdf`, "etab", "prof", ext)).toBe(true);
    // Le dossier d'un collègue, d'un autre établissement, ou d'une leçon.
    expect(cheminDeSesMessages(`${dossierDesMessages("etab", "autre")}${uuid}.pdf`, "etab", "prof", ext)).toBe(false);
    expect(cheminDeSesMessages(`${dossierDesMessages("ailleurs", "prof")}${uuid}.pdf`, "etab", "prof", ext)).toBe(false);
    expect(cheminDeSesMessages(`etab/lecon/${uuid}.pdf`, "etab", "prof", ext)).toBe(false);
    // Ni remontée de dossier, ni extension interdite.
    expect(cheminDeSesMessages(`${dossierDesMessages("etab", "prof")}../autre/${uuid}.pdf`, "etab", "prof", ext)).toBe(false);
    expect(cheminDeSesMessages(`${dossierDesMessages("etab", "prof")}${uuid}.html`, "etab", "prof", ext)).toBe(false);
    expect(cheminDeSesMessages(null, "etab", "prof", ext)).toBe(false);
  });

  it("la direction et la vie scolaire lisent les signalements ; le motif est facultatif et borné", () => {
    expect(peutModerer("DIRECTION")).toBe(true);
    expect(peutModerer("VIE_SCOLAIRE")).toBe(true);
    for (const role of ["ENSEIGNANT", "ELEVE", "PARENT", "SUPER_ADMIN"] as const) expect(peutModerer(role)).toBe(false);
    expect(lireMotif("  insulte  répétée ")).toEqual({ ok: true, motif: "insulte répétée" });
    expect(lireMotif(null)).toEqual({ ok: true, motif: "" });
    expect(lireMotif("x".repeat(301))).toEqual({ ok: false, erreur: "motifTropLong" });
  });
});
