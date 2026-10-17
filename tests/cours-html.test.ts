import { describe, expect, it } from "vitest";
import {
  activerCorrections,
  contientBlocsCorrection,
  estNomPageValide,
  finaliserHtmlCours,
  injecterBasculeThemeCours,
  injecterBattementPresence,
  injecterBlocageCollage,
  injecterBoutonAccueil,
  injecterBoutonPdf,
  injecterCalculatrice,
  injecterConfortLecture,
  injecterConsignesDecoupees,
  injecterContexteEleve,
  injecterDictee,
  injecterMentionDroits,
  injecterMessageDelaiDepasse,
  injecterScriptProgression,
  injecterSignalActiviteSession,
  injecterStylesImpression,
  injecterWidgetAccessibilite,
  injecterWidgetDepot,
  injecterWidgetFeedback,
  injecterWidgetLectureVoixHaute,
  injecterWidgetTuteurIA,
  retirerCorrections,
} from "@/lib/cours-html/cours-interactif";

// Une page de cours comme celles de Nadtech : sections, consignes, zone de
// réponse, cellule de code, corrections dans les trois formats, et un
// mini-document « </body> » dans une chaîne JS (popup Turtle).
const PAGE = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title>Cours</title><style>body{color:#e7f0ff}</style></head>
<body>
<section id="s1"><h2>Partie 1</h2><p class="consigne">Lis le texte. Puis réponds à la question.</p>
  <textarea data-reponse data-question="Q1"></textarea>
  <div class="correction" data-correction><button>Voir</button><div class="correction-body">SOLUTION-1</div></div>
</section>
<section id="s2"><h2>Partie 2</h2>
  <div id="ex1"><textarea class="code">print(1)</textarea></div>
  <div class="correction">SOLUTION-2</div>
  <div data-quiz data-answer="b" data-why="EXPLICATION"><button class="opt" data-v="a">A</button><button class="opt" data-v="b">B</button><p class="feedback"></p></div>
</section>
<script>var popup = "<html><head></head><body>tortue</body></html>";</script>
</body></html>`;

const PREFS = { confortPoliceAdaptee: true, confortInterlignage: true, confortFondTeinte: false, confortAnimationsReduites: true };

/** Chaque widget, avec les paramètres que lui passera la route. */
const WIDGETS: [string, (html: string) => string][] = [
  ["dépôt", (h) => injecterWidgetDepot(h, "cours1")],
  ["délai dépassé", injecterMessageDelaiDepasse],
  ["progression", (h) => injecterScriptProgression(h, "cours1", { ex1: "print(2)" })],
  ["avis", (h) => injecterWidgetFeedback(h, "cours1", null)],
  ["tuteur IA", (h) => injecterWidgetTuteurIA(h, "cours1")],
  ["activité (PC partagé)", injecterSignalActiviteSession],
  ["présence", injecterBattementPresence],
  ["blocage du collage", injecterBlocageCollage],
  ["mention des droits", injecterMentionDroits],
  ["outils d'aide", injecterWidgetAccessibilite],
  ["thème", injecterBasculeThemeCours],
  ["bouton accueil", (h) => injecterBoutonAccueil(h, "/eleve/devoirs")],
  ["bouton PDF", (h) => injecterBoutonPdf(h, "cours1")],
  ["voix haute", injecterWidgetLectureVoixHaute],
  ["calculatrice", injecterCalculatrice],
  ["dictée", injecterDictee],
  ["confort de lecture", (h) => injecterConfortLecture(h, PREFS)],
  ["consignes découpées", injecterConsignesDecoupees],
];

/** Les scripts ajoutés par le moteur (absents de la page d'origine) se compilent. */
function scriptsAjoutes(avant: string, apres: string): string[] {
  const deja = new Set(Array.from(avant.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => m[1]));
  return Array.from(apres.matchAll(/<script>([\s\S]*?)<\/script>/g), (m) => m[1]).filter((s) => !deja.has(s));
}

describe("moteur des cours HTML : corrections", () => {
  it("retire les trois formats de correction quand elles ne sont pas autorisées", () => {
    const html = retirerCorrections(PAGE);
    expect(html).not.toContain("SOLUTION-1");
    expect(html).not.toContain("SOLUTION-2");
    expect(html).not.toContain('data-answer="b"');
    expect(html).not.toContain("EXPLICATION");
    expect(html).not.toContain('class="opt"');
    // L'habillage reste : bouton et conteneur de la correction.
    expect(html).toContain("data-correction");
    expect(html).toContain("Partie 2");
  });

  it("laisse les corrections et prévient la page quand elles sont autorisées", () => {
    const html = activerCorrections(PAGE);
    expect(html).toContain("SOLUTION-1");
    expect(html).toContain("window.__CORRECTION_ACTIVE__ = true");
    expect(html.indexOf("__CORRECTION_ACTIVE__")).toBeLessThan(html.indexOf("</head>"));
  });

  it("dit si une page a des corrections", () => {
    expect(contientBlocsCorrection(PAGE)).toBe(true);
    expect(contientBlocsCorrection("<html><body><p>Rien</p></body></html>")).toBe(false);
  });
});

describe("moteur des cours HTML : widgets", () => {
  const finCorps = PAGE.lastIndexOf("</body>");

  it.each(WIDGETS)("injecte « %s » avant le vrai </body>, sans toucher au mini-document du script", (_, injecter) => {
    const html = injecter(PAGE);
    expect(html).not.toBe(PAGE);
    // Rien après </body> n'a changé, et le contenu ajouté est avant.
    expect(html.endsWith(PAGE.slice(finCorps))).toBe(true);
    expect(html.lastIndexOf("</body>")).toBeGreaterThanOrEqual(finCorps);
    expect(html).toContain('var popup = "<html><head></head><body>tortue</body></html>";');
  });

  it.each(WIDGETS)("le script de « %s » est du JavaScript valide", (_, injecter) => {
    for (const script of scriptsAjoutes(PAGE, injecter(PAGE))) {
      expect(() => new Function(script)).not.toThrow();
    }
  });

  it.each(WIDGETS)("« %s » ne plante pas sur une page sans </body>", (_, injecter) => {
    const sansFin = "<html><head></head><p>Un cours mal fermé";
    expect(() => injecter(sansFin)).not.toThrow();
    expect(typeof injecter(sansFin)).toBe("string");
    expect(() => injecter("")).not.toThrow();
  });

  it("n'injecte pas deux fois l'avis ni le tuteur", () => {
    const une = injecterWidgetFeedback(PAGE, "c", null);
    expect(injecterWidgetFeedback(une, "c", null)).toBe(une);
    const tuteur = injecterWidgetTuteurIA(PAGE, "c");
    expect(injecterWidgetTuteurIA(tuteur, "c")).toBe(tuteur);
  });
});

describe("moteur des cours HTML : données injectées", () => {
  it("échappe les noms et les sauvegardes : impossible de fermer la balise <script>", () => {
    const piege = "</script><script>alert(1)</script>";
    const contexte = injecterContexteEleve(PAGE, { moi: { id: "e1", nom: piege }, camarades: [{ id: "e2", nom: "Lina" }] });
    const progression = injecterScriptProgression(PAGE, "c1", { ex1: piege });
    for (const html of [contexte, progression]) {
      expect(html).not.toContain("<script>alert(1)");
      expect(html).toContain("\\u003c/script>");
    }
  });

  it("applique les réglages de confort de l'élève", () => {
    const html = injecterConfortLecture(PAGE, PREFS);
    expect(html).toContain("lfi-confort-police");
    expect(html).toContain("lfi-confort-interligne");
    expect(html).not.toContain("lfi-confort-fond\"");
  });

  it("chaîne complète : corrections retirées, outils présents, collage bloqué pour l'élève seulement", () => {
    const ctx = {
      corrigeAutorise: false,
      collageLibre: false,
      contexteEleve: null,
      depot: { delaiDepasse: false, coursId: "c1" },
      progression: { coursId: "c1", sauvegardes: {} },
      feedback: { coursId: "c1", avisExistant: null },
    };
    const eleve = finaliserHtmlCours(PAGE, { ...ctx, estProf: false });
    const prof = finaliserHtmlCours(PAGE, { ...ctx, estProf: true });
    expect(eleve).not.toContain("SOLUTION-1");
    expect(eleve).toContain('id="lfi-feedback-widget"');
    expect(eleve.length).toBeGreaterThan(prof.length);
    expect(injecterStylesImpression(PAGE, false)).not.toBe(PAGE);
  });

  it("n'accepte que des noms de page sûrs", () => {
    expect(estNomPageValide("nadtech-nsi-ch1-arithmetique-variables.html")).toBe(true);
    for (const nom of ["../secret.html", "Cours.html", "cours.htm", "-cours.html", "a/b.html", "cours.html.js"]) {
      expect(estNomPageValide(nom)).toBe(false);
    }
  });
});
