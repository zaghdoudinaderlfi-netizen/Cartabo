import { describe, expect, it } from "vitest";
import { avecNomDeTelechargement, lecteurVideo, lireChapitre, lireLecon, voisinAEchanger } from "../lib/cours-regles";

describe("cours par matière : saisie", () => {
  const base = { titre: "Les nombres relatifs", contenu: "", lien: "", video: "", publiee: null };

  it("nettoie le titre, garde les retours à la ligne du texte, normalise les adresses", () => {
    expect(lireChapitre("  Chapitre   1 ")).toEqual({ titre: "Chapitre 1" });
    expect(lireLecon({ titre: "  Addition  de relatifs ", contenu: "  Règle :\r\n- même signe\r\n\r\n- signes contraires  ", lien: " https://exemple.org/fiche ", video: "", publiee: "on" })).toEqual({
      lecon: { titre: "Addition de relatifs", contenu: "Règle :\n- même signe\n\n- signes contraires", lien: "https://exemple.org/fiche", lienIntegre: false, video: null, publiee: true },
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

describe("cours par matière : lien affiché dans la leçon", () => {
  const lecon = (plus: Record<string, unknown>) => lireLecon({ titre: "Titre", contenu: "", lien: "https://exemple.tn/simulateur", video: null, publiee: "on", ...plus });
  it("le lien ne s'intègre à la page que s'il existe et que la case est cochée", () => {
    expect(lecon({ lienIntegre: "on" })).toMatchObject({ lecon: { lien: "https://exemple.tn/simulateur", lienIntegre: true } });
    expect(lecon({})).toMatchObject({ lecon: { lienIntegre: false } });
    expect(lecon({ lien: "", lienIntegre: "on" })).toMatchObject({ lecon: { lien: null, lienIntegre: false } });
    expect(lecon({ lien: "http://exemple.tn", lienIntegre: "on" })).toEqual({ erreur: "lienInvalide" });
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

describe("cours par matière : fichiers joints", () => {
  it("accepte les documents et les images, garde le nom seul, déduit le type de l'extension", async () => {
    const { lireFichier } = await import("../lib/cours-regles");
    expect(lireFichier({ nom: "C:\\Cours\\Fiche  1.PDF", taille: 2048 })).toEqual({ fichier: { nom: "Fiche 1.PDF", extension: "pdf", type: "application/pdf", taille: 2048 } });
    expect(lireFichier({ nom: "dossier/schéma.png", taille: 10 })).toMatchObject({ fichier: { nom: "schéma.png", type: "image/png" } });
    expect(lireFichier({ nom: "درس.docx", taille: 10 })).toMatchObject({ fichier: { extension: "docx" } });
  });

  it("refuse les formats qui peuvent porter du script, les fichiers vides ou trop gros, les noms inutilisables", async () => {
    const { lireFichier, TAILLE_MAX_FICHIER } = await import("../lib/cours-regles");
    for (const nom of ["page.html", "image.svg", "script.js", "archive.zip", "sans-extension", "piege.pdf.exe"]) {
      expect(lireFichier({ nom, taille: 10 }), nom).toEqual({ erreur: "fichierFormat" });
    }
    expect(lireFichier({ nom: "a.pdf", taille: 0 })).toEqual({ erreur: "fichierTaille" });
    expect(lireFichier({ nom: "a.pdf", taille: TAILLE_MAX_FICHIER + 1 })).toEqual({ erreur: "fichierTaille" });
    expect(lireFichier({ nom: "a.pdf", taille: TAILLE_MAX_FICHIER })).toMatchObject({ fichier: { taille: TAILLE_MAX_FICHIER } });
    expect(lireFichier({ nom: "   ", taille: 10 })).toEqual({ erreur: "fichierNom" });
    expect(lireFichier({ nom: `${"a".repeat(120)}.pdf`, taille: 10 })).toEqual({ erreur: "fichierNom" });
    expect(lireFichier({ nom: "a.pdf", taille: "10" })).toEqual({ erreur: "formulaire" });
    expect(lireFichier({ nom: 5, taille: 10 })).toEqual({ erreur: "formulaire" });
  });

  it("un chemin n'est accepté que dans le dossier de la leçon", async () => {
    const { cheminDeLaLecon, dossierDeLaLecon } = await import("../lib/cours-regles");
    const uuid = "3f2b8c1e-4d5a-4e6f-8a9b-0c1d2e3f4a5b";
    expect(dossierDeLaLecon("etab", "lecon")).toBe("etab/lecon/");
    expect(cheminDeLaLecon(`etab/lecon/${uuid}.pdf`, "etab", "lecon")).toBe(true);
    for (const chemin of [`autre/lecon/${uuid}.pdf`, `etab/autre/${uuid}.pdf`, `etab/lecon/../autre/${uuid}.pdf`, `etab/lecon/${uuid}.html`, `etab/lecon/${uuid}.pdf.exe`, `etab/lecon/sous/${uuid}.pdf`, "etab/lecon/nom.pdf", null, 12]) {
      expect(cheminDeLaLecon(chemin, "etab", "lecon"), String(chemin)).toBe(false);
    }
  });

  it("le nom de téléchargement est ajouté à l'adresse signée, encodé une seule fois", () => {
    const adresse = avecNomDeTelechargement("https://x.supabase.co/storage/v1/object/sign/cours-fichiers/e/l/f.pdf?token=abc.def", "Cours d'essai — chapitre 1 & é.pdf");
    const lue = new URL(adresse);
    expect(lue.searchParams.get("download")).toBe("Cours d'essai — chapitre 1 & é.pdf");
    expect(lue.searchParams.get("token")).toBe("abc.def");
    expect(adresse).not.toContain("%25");
    expect(lue.pathname).toBe("/storage/v1/object/sign/cours-fichiers/e/l/f.pdf");
  });
});
