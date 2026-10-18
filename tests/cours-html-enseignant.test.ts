import { describe, expect, it } from "vitest";
import { adresseDePageEnseignant, CSP_PAGE_ENSEIGNANT } from "@/lib/cours-html/catalogue-regles";
import { ENTETES_PAGE_ENSEIGNANT, preparerPage } from "@/lib/cours-html/servir";
import { estPageOutillee } from "@/lib/studio/blocs/pages";
import { schema, schemaReponse } from "@/lib/studio/blocs/html/schema";

const PAGE = `<!doctype html><html><head><title>Ma page</title></head><body><section><h2>Exercice</h2><textarea data-reponse data-question="Q1"></textarea><div class="correction">SOLUTION</div></section></body></html>`;
const OPTIONS = { langue: "fr" as const, estProf: false, corrigeAutorise: false, collageLibre: false, calculatrice: false, confort: null, consignesDecoupees: false, hrefImpression: null, impression: false, pageEnseignant: true };

describe("pages HTML des enseignants (niveau B)", () => {
  it("seules les pages avec l'option « outils » passent par le serveur et le relais", () => {
    expect(estPageOutillee({ type: "html", props: { outils: true } })).toBe(true);
    expect(estPageOutillee({ type: "html", props: { chemin: "x" } })).toBe(false);
    expect(estPageOutillee({ type: "bibliotheque", props: {} })).toBe(true);
    expect(estPageOutillee({ type: "qcm", props: { outils: true } })).toBe(false);
  });

  it("les blocs envoyés avant restent valides ; les réponses anciennes (score) aussi", () => {
    expect(schema.safeParse({ chemin: "", titre: "", hauteur: 600, note: false }).success).toBe(true);
    expect(schemaReponse.safeParse({ score: 3, total: 4 }).success).toBe(true);
    expect(schemaReponse.safeParse({ exercices: { Q1: "oui" }, score: 1, total: 2 }).success).toBe(true);
    expect(schemaReponse.safeParse({ score: 3 }).success).toBe(false);
  });

  it("aucune connexion réseau depuis la page, aucune origine de Cartabo", () => {
    expect(CSP_PAGE_ENSEIGNANT).toMatch(/^sandbox /);
    expect(CSP_PAGE_ENSEIGNANT).toContain("connect-src 'none'");
    expect(CSP_PAGE_ENSEIGNANT).not.toContain("allow-same-origin");
    expect(ENTETES_PAGE_ENSEIGNANT["Content-Security-Policy"]).toBe(CSP_PAGE_ENSEIGNANT);
    expect(adresseDePageEnseignant("b1", "ar", { devoir: "d1" })).toBe("/page-html/b1?langue=ar&devoir=d1");
  });

  it("corrigé retiré, outils d'aide, sans la mention des droits de la bibliothèque", () => {
    const html = preparerPage(PAGE, OPTIONS);
    expect(html).not.toContain("SOLUTION");
    expect(html).toContain("lfi-accessibilite-bouton");
    expect(html).not.toContain("Tous droits réservés");
    expect(preparerPage(PAGE, { ...OPTIONS, pageEnseignant: false })).toContain("Tous droits réservés");
  });
});
