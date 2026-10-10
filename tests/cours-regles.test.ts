import { describe, expect, it } from "vitest";
import { lecteurVideo, lireChapitre, lireLecon, voisinAEchanger } from "../lib/cours-regles";

describe("cours par matière : saisie", () => {
  const base = { titre: "Les nombres relatifs", contenu: "", lien: "", video: "", publiee: null };

  it("nettoie le titre, garde les retours à la ligne du texte, normalise les adresses", () => {
    expect(lireChapitre("  Chapitre   1 ")).toEqual({ titre: "Chapitre 1" });
    expect(lireLecon({ titre: "  Addition  de relatifs ", contenu: "  Règle :\r\n- même signe\r\n\r\n- signes contraires  ", lien: " https://exemple.org/fiche ", video: "", publiee: "on" })).toEqual({
      lecon: { titre: "Addition de relatifs", contenu: "Règle :\n- même signe\n\n- signes contraires", lien: "https://exemple.org/fiche", video: null, publiee: true },
    });
    expect(lireLecon({ ...base, contenu: null })).toMatchObject({ lecon: { contenu: "", lien: null, video: null, publiee: false } });
  });

  it("refuse un titre vide ou trop long, un texte trop long, une adresse qui n'est pas en https", () => {
    expect(lireChapitre("   ")).toEqual({ erreur: "titreObligatoire" });
    expect(lireChapitre(12)).toEqual({ erreur: "formulaire" });
    expect(lireLecon({ ...base, titre: "a".repeat(121) })).toEqual({ erreur: "titreTropLong" });
    expect(lireLecon({ ...base, contenu: "a".repeat(20_001) })).toEqual({ erreur: "contenuTropLong" });
    expect(lireLecon({ ...base, contenu: 5 })).toEqual({ erreur: "formulaire" });
    for (const adresse of ["http://exemple.org", "javascript:alert(1)", "exemple.org"]) {
      expect(lireLecon({ ...base, lien: adresse }), adresse).toEqual({ erreur: "lienInvalide" });
      expect(lireLecon({ ...base, video: adresse }), adresse).toEqual({ erreur: "lienInvalide" });
    }
  });
});

describe("cours par matière : vidéo intégrée", () => {
  it("reconnaît les adresses YouTube et rend le lecteur sans cookie", () => {
    const lecteur = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
    for (const adresse of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s", "https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ", "https://m.youtube.com/shorts/dQw4w9WgXcQ"]) {
      expect(lecteurVideo(adresse), adresse).toBe(lecteur);
    }
  });

  it("toute autre adresse reste un simple lien", () => {
    for (const adresse of [null, "", "https://vimeo.com/123456", "https://youtube.com.exemple.org/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/watch?v=trop-court", "https://www.youtube.com/watch?v=dQw4w9WgXcQ\"><script>", "http://youtu.be/dQw4w9WgXcQ"]) {
      expect(lecteurVideo(adresse), String(adresse)).toBeNull();
    }
  });
});

describe("cours par matière : ordre", () => {
  const liste = [{ id: "a" }, { id: "b" }, { id: "c" }];
  it("échange avec le voisin, et ne bouge pas au bout de la liste", () => {
    expect(voisinAEchanger(liste, "b", "monter")).toEqual([{ id: "b" }, { id: "a" }]);
    expect(voisinAEchanger(liste, "b", "descendre")).toEqual([{ id: "b" }, { id: "c" }]);
    expect(voisinAEchanger(liste, "a", "monter")).toBeNull();
    expect(voisinAEchanger(liste, "c", "descendre")).toBeNull();
    expect(voisinAEchanger(liste, "absent", "monter")).toBeNull();
  });
});
