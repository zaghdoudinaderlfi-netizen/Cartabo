import { describe, expect, it } from "vitest";
import { appliquerDemande, lireReponsePage } from "@/lib/cours-html/pont-regles";

describe("pont page ↔ lecteur : demandes de la page", () => {
  it("sauvegarde d'un exercice, avis, difficulté marquée puis retirée", () => {
    let r = lireReponsePage(undefined);
    const e1 = appliquerDemande(r, { chemin: "/api/progression", donnees: { coursId: "d1", exerciceId: "ex1", code: "print(1)" } }, true);
    expect(e1).toEqual({ type: "enregistrer", reponse: { exercices: { ex1: "print(1)" } } });
    if (e1.type !== "enregistrer") throw new Error();
    r = e1.reponse;
    const e2 = appliquerDemande(r, { chemin: "/api/cours-feedback", donnees: { avis: "NEGATIF" } }, true);
    if (e2.type !== "enregistrer") throw new Error();
    expect(e2.reponse.avis).toBe("NEGATIF");
    const e3 = appliquerDemande(e2.reponse, { chemin: "/api/cartabo/difficulte", donnees: { partie: "2. Boucles", actif: true } }, true);
    if (e3.type !== "enregistrer") throw new Error();
    expect(e3.reponse.difficultes).toEqual(["2. Boucles"]);
    const e4 = appliquerDemande(e3.reponse, { chemin: "/api/cartabo/difficulte", donnees: { partie: "2. Boucles", actif: false } }, true);
    if (e4.type !== "enregistrer") throw new Error();
    expect(e4.reponse.difficultes).toEqual([]);
    expect(e4.reponse.exercices).toEqual({ ex1: "print(1)" });
  });

  it("copie rendue ou fermée : tout est refusé", () => {
    for (const chemin of ["/api/progression", "/api/cours-feedback", "/api/cartabo/difficulte", "/api/comptes-rendus"]) {
      expect(appliquerDemande({}, { chemin, donnees: { exerciceId: "a", code: "b", avis: "POSITIF", partie: "p", actif: true } }, false)).toMatchObject({ type: "refus", status: 403, raison: "ferme" });
    }
  });

  it("demandes mal formées ou inconnues : refusées, sans toucher à la réponse", () => {
    expect(appliquerDemande({}, { chemin: "/api/progression", donnees: { exerciceId: "", code: "x" } }, true)).toMatchObject({ type: "refus", raison: "invalide" });
    expect(appliquerDemande({}, { chemin: "/api/progression", donnees: { exerciceId: "a", code: "x".repeat(20001) } }, true)).toMatchObject({ type: "refus" });
    expect(appliquerDemande({}, { chemin: "/api/cours-feedback", donnees: { avis: "BOF" } }, true)).toMatchObject({ type: "refus" });
    expect(appliquerDemande({}, { chemin: "/api/auth/session", donnees: {} }, true)).toMatchObject({ type: "refus", status: 404 });
    expect(appliquerDemande({}, { chemin: 42, donnees: {} }, true)).toMatchObject({ type: "refus" });
    expect(appliquerDemande({}, { chemin: "/api/comptes-rendus", donnees: { camaradesIds: JSON.stringify(["a", "b", "c", "d"]) } }, true)).toMatchObject({ type: "refus" });
  });

  it("dépôt : réponses rédigées avec leur libellé (à la place de leur sauvegarde par position), fichier et coéquipiers", () => {
    const actuelle = { exercices: { ex1: "print(1)", "reponse-0": "brouillon", "reponse-1": "autre" } };
    const fichier = new File(["%PDF"], "cr.pdf", { type: "application/pdf" });
    const e = appliquerDemande(actuelle, { chemin: "/api/comptes-rendus", donnees: { coursId: "d1", travail: JSON.stringify([{ exercice: "Q1", code: "réponse 1" }, { exercice: "Q1", code: "réponse 2" }]), camaradesIds: JSON.stringify(["e2", "e2"]), fichier } }, true);
    expect(e.type).toBe("deposer");
    if (e.type !== "deposer") throw new Error();
    expect(e.reponse.exercices).toEqual({ ex1: "print(1)", Q1: "réponse 1", "Q1 (2)": "réponse 2" });
    expect(e.coequipiers).toEqual(["e2"]);
    expect(e.fichier).toBe(fichier);
    expect(e.nomFichier).toBe("cr.pdf");
    const sansRien = appliquerDemande(actuelle, { chemin: "/api/comptes-rendus", donnees: {} }, true);
    expect(sansRien).toMatchObject({ type: "deposer", fichier: null, coequipiers: [], reponse: actuelle });
  });

  it("une réponse en base mal formée se lit vide", () => {
    expect(lireReponsePage({ exercices: "pas un objet" })).toEqual({});
    expect(lireReponsePage({ avis: "POSITIF", groupe: [{ id: "e2", nom: "Lina" }] })).toEqual({ avis: "POSITIF", groupe: [{ id: "e2", nom: "Lina" }] });
  });

  it("tuteur : sans corps, les questions restantes ; avec, la question ; permis même copie rendue", () => {
    expect(appliquerDemande({}, { chemin: "/api/tuteur-ia", donnees: null }, false)).toEqual({ type: "tuteur", demande: null });
    expect(appliquerDemande({}, { chemin: "/api/tuteur-ia", donnees: { coursId: "d1", exerciceId: "s1", enonce: "Boucles", code: "for i", question: "Pourquoi ?" } }, false)).toEqual({ type: "tuteur", demande: { question: "Pourquoi ?", enonce: "Boucles", code: "for i" } });
    expect(appliquerDemande({}, { chemin: "/api/tuteur-ia", donnees: { question: 42 } }, true)).toMatchObject({ type: "refus", raison: "invalide" });
  });
});

