import { describe, expect, it } from "vitest";
import { DEFINITIONS, nouveauBloc, outilsProposes, validerContenu } from "../lib/studio/blocs/registre";
import { contenuDuModele, MODELES } from "../lib/studio/modeles";
import { idDeBloc, schemaEnregistrement, titreDeCopie } from "../lib/studio/regles";

const texte = (t: string) => ({ doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: t, marks: [{ type: "bold" }] }] }] } });

describe("studio : registre des outils", () => {
  it("chaque outil a un nom technique unique, des réglages de départ valides et une clé de traduction", () => {
    const types = DEFINITIONS.map((d) => d.meta.type);
    expect(new Set(types).size).toBe(types.length);
    for (const d of DEFINITIONS) {
      expect(d.meta.type).toMatch(/^[a-z][a-z0-9-]*$/);
      expect(d.schema.safeParse(d.defaut()).success).toBe(true);
      expect(nouveauBloc(d.meta.type, "x")).toMatchObject({ id: "x", type: d.meta.type, version: d.meta.version });
    }
    expect(nouveauBloc("inexistant", "x")).toBeNull();
  });

  it("un contenu valide passe ; un type inconnu ou des réglages invalides sont refusés", () => {
    const ok = validerContenu([
      { id: "a", type: "titre", version: 1, props: { texte: "Les réseaux", niveau: 2 } },
      { id: "b", type: "texte", version: 1, props: texte("Bonjour") },
      { id: "c", type: "separateur", version: 1, props: {} },
    ]);
    expect(ok.ok).toBe(true);
    expect(validerContenu([{ id: "a", type: "video-piege", version: 1, props: {} }])).toEqual({ ok: false, erreur: { blocId: "a", type: "video-piege", raison: "typeInconnu" } });
    expect(validerContenu([{ id: "a", type: "titre", version: 1, props: { texte: "x", niveau: 7 } }])).toMatchObject({ ok: false, erreur: { raison: "reglagesInvalides" } });
    // Texte : un nœud ou un lien hors liste est refusé (pas de HTML ni de javascript:).
    expect(validerContenu([{ id: "a", type: "texte", version: 1, props: { doc: { type: "doc", content: [{ type: "image", attrs: { src: "x" } }] } } }]).ok).toBe(false);
    expect(validerContenu([{ id: "a", type: "texte", version: 1, props: { doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }] }] } } }]).ok).toBe(false);
    expect(validerContenu([{ id: "a", type: "separateur", version: 1, props: { intrus: 1 } }]).ok).toBe(false);
  });

  it("les outils proposés suivent le choix de l'établissement", () => {
    const tous = ["titre", "texte", "encadre", "image", "video", "qcm", "trous", "vrai-faux", "association", "ordre", "image-legendee", "reponse-libre", "depot", "document", "lien", "bibliotheque", "python", "html", "minuteur", "separateur"];
    expect(outilsProposes({}, "SNT").map((m) => m.type)).toEqual(tous);
    expect(outilsProposes({ separateur: false, qcm: false }, "SNT").map((m) => m.type)).toEqual(tous.filter((t) => t !== "separateur" && t !== "qcm"));
  });

  it("les modèles de départ donnent un contenu valide", () => {
    for (const m of MODELES) {
      const contenu = contenuDuModele(m, (cle) => `«${cle}»`);
      expect(contenu.length).toBeGreaterThan(2);
      expect(validerContenu(contenu).ok).toBe(true);
    }
  });

  it("règles : titre de copie, identifiants de blocs, enregistrement", () => {
    expect(titreDeCopie("Les réseaux", "(copie)")).toBe("Les réseaux (copie)");
    expect(titreDeCopie("x".repeat(200), "(copie)")).toHaveLength(160);
    let n = 0;
    const alea = () => [0.1, 0.1, 0.2][n++ % 3];
    const premier = idDeBloc(new Set(), alea);
    expect(idDeBloc(new Set([premier]), alea)).not.toBe(premier);
    const base = { coursId: "c", titre: "T", titreAr: null, langue: "FR", contenu: [], base: new Date().toISOString() };
    expect(schemaEnregistrement.safeParse(base).success).toBe(true);
    expect(schemaEnregistrement.safeParse({ ...base, titre: "   " }).success).toBe(false);
    expect(schemaEnregistrement.safeParse({ ...base, langue: "EN" }).success).toBe(false);
  });
});
