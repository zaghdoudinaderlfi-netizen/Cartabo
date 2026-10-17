import { describe, expect, it } from "vitest";
import { mediasDuContenu, pourEleve, problemeDePublication, validerContenu } from "../lib/studio/blocs/registre";
import { adresseIntegree, lireLienVideo } from "../lib/studio/blocs/video/schema";
import { lireAdresse } from "../lib/studio/blocs/lien/schema";
import { fichierPermis } from "../lib/studio/blocs/depot/schema";
import { cheminDeLEtablissement, cheminDuCours, lireMedia } from "../lib/studio/medias";

const IMG = "studio/etab1/cours1/0b8f2d4e-1c3a-4b5d-9e6f-7a8b9c0d1e2f.png";
const bloc = (id: string, type: string, props: Record<string, unknown>) => ({ id, type, version: 1, props });

describe("studio : outils essentiels", () => {
  it("chaque outil refuse un contenu invalide", () => {
    const refuse = (type: string, props: Record<string, unknown>) => expect(validerContenu([bloc("x", type, props)]).ok).toBe(false);
    refuse("encadre", { sorte: "piege", titre: "", doc: { type: "doc" } });
    refuse("image", { chemin: "../../secret.png", alt: "", legende: "", largeur: "pleine" });
    refuse("image", { chemin: "https://exemple.tn/a.png", alt: "", legende: "", largeur: "pleine" });
    refuse("video", { source: "youtube", idVideo: "<script>", titre: "", legende: "" });
    refuse("video", { source: "iframe", src: "https://piege.tn", titre: "", legende: "" });
    refuse("trous", { texte: "x".repeat(5000), majuscules: false, accents: false });
    refuse("reponse-libre", { consigne: "", format: "roman", bareme: 1 });
    refuse("depot", { consigne: "", formats: [], tailleMaxMo: 20, fichiersMax: 1, camera: true, bareme: 1 });
    refuse("depot", { consigne: "", formats: ["image"], tailleMaxMo: 500, fichiersMax: 1, camera: true, bareme: 1 });
    refuse("lien", { url: "javascript:alert(1)", libelle: "", description: "", style: "carte" });
    expect(validerContenu([bloc("x", "image", { chemin: IMG, alt: "Un réseau", legende: "", largeur: "pleine" })]).ok).toBe(true);
  });

  it("publication : le premier bloc incomplet est signalé", () => {
    expect(problemeDePublication([bloc("a", "titre", { texte: "T", niveau: 2 })])).toBeNull();
    expect(problemeDePublication([bloc("a", "image", { chemin: IMG, alt: " ", legende: "", largeur: "pleine" })])).toEqual({ blocId: "a", type: "image", cle: "image", raison: "altManquant" });
    expect(problemeDePublication([bloc("a", "video", { source: "aucune", titre: "", legende: "" })])?.raison).toBe("videoManquante");
    expect(problemeDePublication([bloc("a", "lien", { url: "", libelle: "", description: "", style: "carte" })])?.raison).toBe("adresse");
  });

  it("pour l'élève : les bonnes réponses disparaissent, le reste ne change pas", () => {
    const contenu = [
      bloc("t", "titre", { texte: "T", niveau: 2 }),
      bloc("q", "qcm", { question: "?", choix: [{ id: "a", texte: "oui", correct: true }, { id: "b", texte: "non", correct: false }], melanger: false, explication: "parce que" }),
    ];
    const eleve = pourEleve(contenu);
    expect(eleve[0]).toEqual(contenu[0]);
    expect(JSON.stringify(eleve[1])).not.toContain('"correct":true');
    expect(JSON.stringify(eleve[1])).not.toContain("parce que");
  });

  it("vidéo : liens YouTube et Vimeo reconnus, intégrés sans cookies", () => {
    expect(lireLienVideo("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toEqual({ source: "youtube", idVideo: "dQw4w9WgXcQ" });
    expect(lireLienVideo("https://youtu.be/dQw4w9WgXcQ")).toEqual({ source: "youtube", idVideo: "dQw4w9WgXcQ" });
    expect(lireLienVideo("https://youtube.com/shorts/dQw4w9WgXcQ")).toEqual({ source: "youtube", idVideo: "dQw4w9WgXcQ" });
    expect(lireLienVideo("https://vimeo.com/76979871")).toEqual({ source: "vimeo", idVideo: "76979871" });
    expect(lireLienVideo("https://piege.tn/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(lireLienVideo("javascript:alert(1)")).toBeNull();
    expect(adresseIntegree({ source: "youtube", idVideo: "dQw4w9WgXcQ", titre: "", legende: "" })).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\//);
    expect(adresseIntegree({ source: "vimeo", idVideo: "76979871", titre: "", legende: "" })).toContain("dnt=1");
  });

  it("lien : http(s) seulement, https ajouté s'il manque", () => {
    expect(lireAdresse("edunet.tn/manuel")).toBe("https://edunet.tn/manuel");
    expect(lireAdresse("http://exemple.tn")).toBe("http://exemple.tn/");
    expect(lireAdresse("javascript:alert(1)")).toBeNull();
    expect(lireAdresse("bonjour")).toBeNull();
  });

  it("fichiers : formats et tailles, dossier du cours, lecture limitée à l'établissement", () => {
    expect(lireMedia("image", "schema.PNG", 1000)).toMatchObject({ ok: true, type: "image/png" });
    expect(lireMedia("image", "page.svg", 1000)).toEqual({ ok: false, erreur: "mediaFormat" });
    expect(lireMedia("video", "cours.mp4", 60 * 1024 * 1024)).toEqual({ ok: false, erreur: "mediaTaille" });
    expect(cheminDuCours(IMG, "etab1", "cours1")).toBe(true);
    expect(cheminDuCours(IMG, "etab1", "cours2")).toBe(false);
    expect(cheminDeLEtablissement(IMG, "etab1")).toBe(true);
    expect(cheminDeLEtablissement(IMG, "etab2")).toBe(false);
    expect(cheminDeLEtablissement("studio/etab1/../etab2/x.png", "etab1")).toBe(false);
    expect(mediasDuContenu([bloc("a", "image", { chemin: IMG, alt: "", legende: "", largeur: "pleine" }), bloc("b", "image", { chemin: IMG, alt: "", legende: "", largeur: "pleine" })])).toEqual([IMG]);
    expect(fichierPermis({ formats: ["image", "pdf"], tailleMaxMo: 20 }, "copie.PDF", 1000)).toBeNull();
    expect(fichierPermis({ formats: ["image"], tailleMaxMo: 20 }, "copie.pdf", 1000)).toBe("format");
    expect(fichierPermis({ formats: ["image"], tailleMaxMo: 1 }, "photo.jpg", 2 * 1024 * 1024)).toBe("taille");
  });
});
