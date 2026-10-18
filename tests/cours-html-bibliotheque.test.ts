import { describe, expect, it } from "vitest";
import { adresseDePage, fichiersDeLaPage, idDePage, SANDBOX_PAGE, titreDeLaPage, type PageCatalogue } from "@/lib/cours-html/catalogue-regles";
import { TEXTES_AR } from "@/lib/cours-html/habillage";
import { ENTETES_PAGE, injecterApresOuvertureHead, preparerPage, SCRIPT_STOCKAGE_ISOLE, type OptionsPage } from "@/lib/cours-html/servir";
import type { EleveSurLaPage } from "@/lib/cours-html/bibliotheque";

const TRAVAIL: EleveSurLaPage = {
  devoirId: "d1",
  moi: { id: "e1", nom: "Yassine" },
  camarades: [{ id: "e2", nom: "Lina" }],
  sauvegardes: { ex1: "print(2)" },
  avis: null,
  difficultes: ["2. Partie 2"],
  modifiable: true,
  depot: "ouvert",
};

const PAGE = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Cours</title><script>localStorage.getItem("nadtech_theme")</script></head>
<body>
<section><h2>Partie 1</h2><p class="enonce">Lis le texte. Puis réponds. Enfin vérifie.</p><textarea></textarea>
<div class="correction" data-correction><div class="correction-body">SOLUTION</div></div></section>
<section><h2>Partie 2</h2><div data-quiz data-answer="a"><button class="opt">A</button></div></section>
</body></html>`;

const ELEVE: OptionsPage = {
  langue: "fr",
  estProf: false,
  corrigeAutorise: false,
  collageLibre: false,
  calculatrice: true,
  confort: { confortPoliceAdaptee: true, confortInterlignage: false, confortFondTeinte: false, confortAnimationsReduites: false },
  consignesDecoupees: true,
  hrefImpression: "/bibliotheque/cours?langue=fr&devoir=d1&impression=1",
  impression: false,
};

describe("bibliothèque : catalogue", () => {
  const page: PageCatalogue = { id: "nadtech-nsi-ch1", titreFr: "Arithmétique", titreAr: null, fr: "nadtech-nsi-ch1.html", ar: null };

  it("regroupe les versions française et arabe sous un même identifiant", () => {
    expect(idDePage("nadtech-nsi-ch1.html")).toBe("nadtech-nsi-ch1");
    expect(idDePage("nadtech-nsi-ch1-ar.html")).toBe("nadtech-nsi-ch1");
  });

  it("sert la langue demandée, sinon l'autre", () => {
    expect(fichiersDeLaPage(page, "fr")).toEqual({ fichier: "nadtech-nsi-ch1.html", langue: "fr" });
    expect(fichiersDeLaPage(page, "ar")).toEqual({ fichier: "nadtech-nsi-ch1.html", langue: "fr" });
    expect(fichiersDeLaPage({ ...page, ar: "nadtech-nsi-ch1-ar.html" }, "ar")).toEqual({ fichier: "nadtech-nsi-ch1-ar.html", langue: "ar" });
    expect(fichiersDeLaPage({ ...page, fr: null }, "fr")).toBeNull();
    expect(titreDeLaPage(page, "ar")).toBe("Arithmétique");
  });

  it("construit l'adresse dans le contexte d'un devoir ou d'un cours", () => {
    expect(adresseDePage("p", "ar", { devoir: "d1" })).toBe("/bibliotheque/p?langue=ar&devoir=d1");
    expect(adresseDePage("p", "fr", { cours: "c1", impression: true })).toBe("/bibliotheque/p?langue=fr&cours=c1&impression=1");
  });
});

describe("bibliothèque : isolement", () => {
  it("le cadre et l'en-tête n'accordent jamais l'origine de Cartabo", () => {
    expect(SANDBOX_PAGE).not.toContain("allow-same-origin");
    expect(SANDBOX_PAGE).not.toContain("allow-top-navigation");
    const csp = ENTETES_PAGE["Content-Security-Policy"];
    expect(csp).toMatch(/^sandbox /);
    expect(csp).not.toContain("allow-same-origin");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(ENTETES_PAGE["Cache-Control"]).toContain("no-store");
  });

  it("place le remplaçant de localStorage avant tout script de la page", () => {
    const html = preparerPage(PAGE, ELEVE);
    expect(html.indexOf(SCRIPT_STOCKAGE_ISOLE)).toBeGreaterThan(-1);
    expect(html.indexOf(SCRIPT_STOCKAGE_ISOLE)).toBeLessThan(html.indexOf('localStorage.getItem("nadtech_theme")'));
    expect(() => new Function(SCRIPT_STOCKAGE_ISOLE.replace(/<\/?script>/g, ""))).not.toThrow();
    expect(injecterApresOuvertureHead("<p>sans head</p>", "X")).toBe("X<p>sans head</p>");
  });
});

describe("bibliothèque : page préparée", () => {
  it("élève : corrigé retiré, collage bloqué, outils et réglages de son profil", () => {
    const html = preparerPage(PAGE, ELEVE);
    expect(html).not.toContain("SOLUTION");
    expect(html).not.toContain('data-answer="a"');
    expect(html).toContain("lfi-accessibilite-bouton");
    expect(html).toContain("lfi-calculatrice-style");
    expect(html).toContain("lfi-confort-police");
    expect(html).toContain("lfi-consignes-style");
    expect(html).toContain("Le copier-coller est désactivé ici");
    expect(html).toContain('href="/bibliotheque/cours?langue=fr&amp;devoir=d1&amp;impression=1"'.replace(/&amp;/g, "&"));
    // Rien de ce qui passe par la session (phases 3 et 5).
    for (const absent of ["/api/progression", "/api/comptes-rendus", "/api/cours-feedback", "/api/tuteur-ia", "/api/presence", "/api/auth"]) expect(html).not.toContain(absent);
  });

  it("enseignant : corrigé et collage libres ; sans calculatrice ni consignes si non demandées", () => {
    const html = preparerPage(PAGE, { ...ELEVE, estProf: true, corrigeAutorise: true, collageLibre: true, calculatrice: false, confort: null, consignesDecoupees: false });
    expect(html).toContain("SOLUTION");
    expect(html).toContain("__CORRECTION_ACTIVE__");
    expect(html).not.toContain("Le copier-coller est désactivé ici");
    expect(html).not.toContain("lfi-calculatrice-style");
    expect(html).not.toContain("lfi-consignes-style");
  });

  it("version imprimable : la page seule, sans outils", () => {
    const html = preparerPage(PAGE, { ...ELEVE, impression: true });
    expect(html).toContain("lfi-impression-lancer");
    expect(html).not.toContain("lfi-accessibilite-bouton");
    expect(html).not.toContain("SOLUTION");
  });

  it("couleurs et icônes de Cartabo à la place de celles de Nadtech", () => {
    const html = preparerPage(PAGE, ELEVE);
    expect(html).toContain("#1F4D3A");
    expect(html).not.toMatch(/#1e293b|#38bdf8|#a78bfa/i);
    expect(html).not.toContain("'🧮'");
    expect(html).toContain("<svg");
  });

  it("page arabe : tous les textes des outils traduits, aucune clé de traduction perdue", () => {
    const versions = (langue: "fr" | "ar") =>
      [preparerPage(PAGE, { ...ELEVE, langue, eleve: TRAVAIL, tuteur: true }), preparerPage(PAGE, { ...ELEVE, langue, eleve: { ...TRAVAIL, modifiable: false, depot: "delai" } }), preparerPage(PAGE, { ...ELEVE, langue, impression: true })].join("\n");
    const fr = versions("fr");
    const ar = versions("ar");
    const imprime = ar;
    for (const [cle, traduction] of TEXTES_AR) {
      // Chaque clé existe bien dans ce que le moteur injecte (sinon la traduction ne s'appliquerait jamais)…
      expect(fr.includes(cle), `clé introuvable : ${cle}`).toBe(true);
      // … et disparaît au profit de l'arabe.
      expect(ar.includes(cle), `non traduit : ${cle}`).toBe(false);
      expect(ar.includes(traduction) || imprime.includes(traduction)).toBe(true);
    }
    // Les scripts restent du JavaScript valide une fois traduits.
    for (const m of ar.matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(() => new Function(m[1])).not.toThrow();
  });

  it("élève dont la copie est ouverte : relais, sauvegardes restaurées, dépôt, avis, difficultés", () => {
    const html = preparerPage(PAGE, { ...ELEVE, eleve: TRAVAIL });
    const relais = html.indexOf("cartabo-api");
    expect(relais).toBeGreaterThan(-1);
    expect(relais).toBeLessThan(html.indexOf('localStorage.getItem("nadtech_theme")'));
    expect(html).toContain("window.__CONTEXTE_ELEVE__");
    expect(html).toContain('"ex1":"print(2)"');
    expect(html).toContain('id="lfi-cr-widget"');
    expect(html).toContain("lfi-feedback-widget");
    expect(html).toContain("cartabo-difficulte-style");
    expect(html).toContain('["2. Partie 2"]');
    expect(html).toContain("ton travail est rendu");
    // Sans fournisseur d'IA configuré, pas de tuteur ; avec, le bouton est là.
    expect(html).not.toContain('id="lfi-tuteur-panneau"');
    expect(preparerPage(PAGE, { ...ELEVE, eleve: TRAVAIL, tuteur: true })).toContain('id="lfi-tuteur-panneau"');
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(() => new Function(m[1])).not.toThrow();
  });

  it("copie rendue : réponses restaurées, ni dépôt ni boutons « pas compris » ; enseignant : rien de tout cela", () => {
    const rendue = preparerPage(PAGE, { ...ELEVE, eleve: { ...TRAVAIL, modifiable: false, depot: null } });
    expect(rendue).toContain('"ex1":"print(2)"');
    expect(rendue).not.toContain('id="lfi-cr-widget"');
    expect(rendue).not.toContain("cartabo-difficulte-style");
    expect(rendue).not.toContain('id="lfi-feedback-widget"');
    const prof = preparerPage(PAGE, { ...ELEVE, estProf: true });
    expect(prof).not.toContain("cartabo-api");
    expect(prof).not.toContain('id="lfi-cr-widget"');
  });
});
