import { describe, expect, it } from "vitest";
import { OCTETS_MAX, PAGES_PDF_MAX, blocsImportes, lireLien, refusDuFichier, sorteDuFichier, titrePropose } from "../lib/studio/import-regles";
import { validerContenu } from "../lib/studio/blocs/registre";

const page = (n: number) => ({ chemin: `studio/e1/c1/page${n}.webp`, largeur: 1400, hauteur: 1980, texte: `Page ${n}` });

describe("importer mes documents : fichiers acceptés et limites", () => {
  it("sorte d'après l'extension ; refus clair : format, taille, pages, vide", () => {
    expect(sorteDuFichier("Fiche.PDF")).toBe("pdf");
    expect(sorteDuFichier("cours.docx")).toBe("docx");
    expect(sorteDuFichier("photo.jpeg")).toBe("image");
    expect(sorteDuFichier("film.mp4")).toBe("video");
    expect(sorteDuFichier("vieux.doc")).toBeNull();
    expect(refusDuFichier("x.exe", 10)).toBe("format");
    expect(refusDuFichier("x.pdf", 0)).toBe("vide");
    expect(refusDuFichier("x.pdf", OCTETS_MAX + 1)).toBe("taille");
    expect(refusDuFichier("x.pdf", 1000, PAGES_PDF_MAX + 1)).toBe("pages");
    expect(refusDuFichier("x.pdf", 1000, PAGES_PDF_MAX)).toBeNull();
  });

  it("liens : YouTube et Vimeo deviennent des vidéos, les autres des liens ; « https:// » ajouté", () => {
    expect(lireLien("https://youtu.be/dQw4w9WgXcQ")).toMatchObject({ sorte: "video", source: "youtube", idVideo: "dQw4w9WgXcQ" });
    expect(lireLien("vimeo.com/76979871")).toMatchObject({ sorte: "video", source: "vimeo", idVideo: "76979871" });
    expect(lireLien("fr.wikipedia.org/wiki/Fraction")).toEqual({ sorte: "lien", url: "https://fr.wikipedia.org/wiki/Fraction" });
    expect(lireLien("javascript:alert(1)")).toBeNull();
    expect(lireLien("pas un lien")).toBeNull();
  });

  it("titre proposé : le nom du premier fichier", () => {
    expect(titrePropose(["fiche_fractions-3e.pdf", "b.pdf"])).toBe("fiche fractions 3e");
    expect(titrePropose([])).toBe("");
  });
});

describe("importer mes documents : blocs du cours (mode simple)", () => {
  it("documents et textes d'abord, puis vidéos et liens ; tout passe la validation du registre", () => {
    const blocs = blocsImportes([
      { sorte: "lien", nom: "Wikipédia", url: "https://fr.wikipedia.org/wiki/Fraction" },
      { sorte: "document", nom: "fiche.pdf", pages: [page(1), page(2), page(3)] },
      { sorte: "video-lien", nom: "https://youtu.be/dQw4w9WgXcQ", source: "youtube", idVideo: "dQw4w9WgXcQ" },
      { sorte: "texte", nom: "cours.docx", paragraphes: ["Les fractions", "", "- un demi", "- un tiers"] },
      { sorte: "video-fichier", nom: "experience.mp4", chemin: "studio/e1/c1/video1.mp4" },
    ]);
    expect(blocs.map((b) => b.type)).toEqual(["document", "texte", "lien", "video", "video"]);
    expect(blocs[0].props).toMatchObject({ pages: [page(1), page(2), page(3)], zones: [] });
    expect(blocs[3].props).toMatchObject({ source: "youtube", idVideo: "dQw4w9WgXcQ" });
    expect(blocs[4].props).toMatchObject({ source: "fichier", chemin: "studio/e1/c1/video1.mp4", titre: "experience" });
    expect(new Set(blocs.map((b) => b.id)).size).toBe(blocs.length);
    expect(validerContenu(blocs).ok).toBe(true);
  });

  it("un très long document est coupé en blocs de 20 pages ; un Word vide ne donne rien ; identifiants libres", () => {
    const pages = Array.from({ length: 25 }, (_, i) => page(i + 1));
    const blocs = blocsImportes([{ sorte: "document", nom: "photos", pages }, { sorte: "texte", nom: "vide.docx", paragraphes: ["", "  "] }], new Set(["b000001"]));
    expect(blocs.map((b) => (b.props.pages as unknown[]).length)).toEqual([20, 5]);
    expect(blocs.some((b) => b.id === "b000001")).toBe(false);
    expect(validerContenu(blocs).ok).toBe(true);
  });
});
