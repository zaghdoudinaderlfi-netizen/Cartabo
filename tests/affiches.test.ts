import { describe, expect, it } from "vitest";
import { affichesDuJour, dansLaPeriode } from "../lib/affiches";

describe("affiches de la page de connexion", () => {
  it("une période borne l'affichage, même à cheval sur le Nouvel An", () => {
    expect(dansLaPeriode("10-10", null, null)).toBe(true);
    expect(dansLaPeriode("03-05", "03-01", "03-08")).toBe(true);
    expect(dansLaPeriode("03-09", "03-01", "03-08")).toBe(false);
    expect(dansLaPeriode("08-13", "08-01", null)).toBe(true);
    expect(dansLaPeriode("07-31", "08-01", null)).toBe(false);
    expect(dansLaPeriode("01-02", "12-20", "01-05")).toBe(true);
    expect(dansLaPeriode("12-25", "12-20", "01-05")).toBe(true);
    expect(dansLaPeriode("06-01", "12-20", "01-05")).toBe(false);
  });

  const texte = { surtitre: "", titre: "Titre", texte: "" };
  const brutes = [
    { id: "a", type: "texte", couleur: "vert", icone: "etoile", fr: texte, ar: { ...texte, titre: "عنوان" }, media: null, du: null, au: null },
    { id: "b", type: "texte", couleur: "rose", icone: "coeur", fr: texte, ar: null, media: null, du: "03-01", au: "03-08" },
    { id: "c", type: "image", couleur: "vert", icone: "etoile", fr: null, ar: null, media: "/connexion/affiches/photo.jpg", du: null, au: null },
    { id: "d", type: "video", couleur: "vert", icone: "etoile", fr: null, ar: null, media: "/connexion/affiches/film.mp4", du: null, au: null },
  ];

  it("le jour (heure de Tunis) et la langue choisissent les affiches", () => {
    expect(affichesDuJour("fr", new Date("2026-10-10T10:00:00Z"), brutes).map((a) => a.id)).toEqual(["a", "c", "d"]);
    expect(affichesDuJour("fr", new Date("2027-03-05T10:00:00Z"), brutes).map((a) => a.id)).toEqual(["a", "b", "c", "d"]);
    // 23 h 30 UTC le 28 février : déjà le 1er mars à Tunis.
    expect(affichesDuJour("fr", new Date("2027-02-28T23:30:00Z"), brutes).map((a) => a.id)).toContain("b");
    // Sans traduction arabe, une affiche de texte ne passe qu'en français ; les fichiers passent partout.
    const ar = affichesDuJour("ar", new Date("2027-03-05T10:00:00Z"), brutes);
    expect(ar.map((a) => a.id)).toEqual(["a", "c", "d"]);
    expect(ar[0].texte?.titre).toBe("عنوان");
    expect(ar[2].type).toBe("video");
  });

  it("les affiches livrées sont complètes dans les deux langues", () => {
    const fr = affichesDuJour("fr");
    expect(fr.length).toBeGreaterThanOrEqual(5);
    expect(affichesDuJour("ar").length).toBe(fr.length);
  });
});
