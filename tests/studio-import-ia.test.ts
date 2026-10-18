import { describe, expect, it } from "vitest";
import { JSON_SCHEMA_SORTIE, docDeParagraphes, schemaSortieIa, versCours, type BlocIa } from "../lib/studio/import-ia-regles";
import { grade, zoneJuste } from "../lib/studio/blocs/document/grade";
import { masquer, schema as schemaDocument, schemaReponse as schemaReponseDocument, verifier, type PropsDocument } from "../lib/studio/blocs/document/schema";
import { validerContenu } from "../lib/studio/blocs/registre";

const vide: BlocIa = { type: "texte", niveau: 0, sorte: "aucune", titre: "", paragraphes: [], question: "", choix: [], explication: "", texte_a_trous: "", format: "longue" };
const b = (modif: Partial<BlocIa>): BlocIa => ({ ...vide, ...modif });

describe("studio : conversion par l'IA", () => {
  it("chaque bloc rendu par le modèle devient un bloc valide du studio", () => {
    const { titre, contenu, ecartes } = versCours({
      titre: "  Les   réseaux ",
      blocs: [
        b({ type: "titre", titre: "Introduction", niveau: 1 }),
        b({ type: "texte", paragraphes: ["Un réseau relie des machines.", "- un routeur", "- un switch", "Fin."] }),
        b({ type: "encadre", sorte: "definition", paragraphes: ["Un **protocole** est une règle."] }),
        b({ type: "qcm", question: "Quel protocole sert au web ?", choix: [{ texte: "HTTP", correct: true }, { texte: "FTP", correct: false }], explication: "HTTP." }),
        b({ type: "trous", texte_a_trous: "La capitale est *Tunis|تونس*." }),
        b({ type: "reponse_libre", question: "Expliquez.", format: "courte" }),
        b({ type: "separateur" }),
      ],
    });
    expect(titre).toBe("Les réseaux");
    expect(ecartes).toBe(0);
    expect(contenu.map((c) => c.type)).toEqual(["titre", "texte", "encadre", "qcm", "trous", "reponse-libre", "separateur"]);
    expect(validerContenu(contenu).ok).toBe(true);
    expect(new Set(contenu.map((c) => c.id)).size).toBe(contenu.length);
    expect(JSON.stringify(contenu[2])).not.toContain("**");
  });

  it("un QCM sans bonne réponse devient une question ouverte ; les blocs vides sont ignorés", () => {
    const { contenu } = versCours({ titre: "T", blocs: [b({ type: "qcm", question: "Pourquoi ?", choix: [{ texte: "A", correct: false }, { texte: "B", correct: false }] }), b({ type: "texte", paragraphes: ["  "] }), b({ type: "trous", texte_a_trous: "sans trou" }), b({ type: "titre", titre: "" })] });
    expect(contenu.map((c) => c.type)).toEqual(["reponse-libre"]);
  });

  it("paragraphes et listes ; schéma de sortie cohérent avec la validation", () => {
    const doc = docDeParagraphes(["A", "- x", "• y", "B"]);
    expect(doc.content.map((n) => n.type)).toEqual(["paragraph", "bulletList", "paragraph"]);
    expect(doc.content[1].content).toHaveLength(2);
    expect(docDeParagraphes([]).content).toEqual([{ type: "paragraph" }]);
    const requis = JSON_SCHEMA_SORTIE.properties.blocs.items.required;
    expect([...requis].sort()).toEqual(Object.keys(vide).sort());
    expect(schemaSortieIa.safeParse({ titre: "x", blocs: [{ ...vide, type: "image" }] }).success).toBe(false);
  });
});

describe("studio : document à compléter", () => {
  const props: PropsDocument = {
    consigne: "Complétez.",
    pages: [{ chemin: "studio/e1/c1/0b8f2d4e-1c3a-4b5d-9e6f-7a8b9c0d1e2f.webp", largeur: 1400, hauteur: 1980, texte: "" }],
    zones: [
      { id: "z1", page: 0, type: "champ", x: 10, y: 10, l: 180, h: 40, attendu: "Tunis|تونس", options: [], tolerance: 0 },
      { id: "z2", page: 0, type: "case", x: 10, y: 80, l: 40, h: 40, attendu: "oui", options: [], tolerance: 0 },
      { id: "z3", page: 0, type: "case", x: 10, y: 140, l: 40, h: 40, attendu: "non", options: [], tolerance: 0 },
      { id: "z4", page: 0, type: "texte", x: 10, y: 200, l: 400, h: 120, attendu: "", options: [], tolerance: 0 },
    ],
    majuscules: false,
    accents: false,
    bareme: 3,
    dessin: false,
  };

  it("correction : mot (variantes, tolérances), cases à cocher ou à laisser ; les zones sans réponse attendue ne comptent pas", () => {
    expect(grade(props, { champs: { z1: "tunis", z2: true } })).toEqual({ points: 3, sur: 3 });
    expect(grade(props, { champs: { z1: "Sfax", z2: false, z3: true } })).toEqual({ points: 0, sur: 3 });
    expect(zoneJuste(props, props.zones[0], "تونس")).toBe(true);
    expect(grade({ ...props, zones: [props.zones[3]] }, { champs: {} })).toBeNull();
  });

  it("nombre (virgule, tolérance) et liste de choix", () => {
    const zones = [
      { id: "n1", page: 0, type: "nombre" as const, x: 0, y: 0, l: 100, h: 40, attendu: "3,14", options: [], tolerance: 0.01 },
      { id: "l1", page: 0, type: "liste" as const, x: 0, y: 50, l: 100, h: 40, attendu: "Carthage", options: ["Rome", "Carthage"], tolerance: 0 },
    ];
    const p = { ...props, zones };
    expect(grade(p, { champs: { n1: "3.141", l1: "Carthage" } })).toEqual({ points: 2, sur: 2 });
    expect(grade(p, { champs: { n1: "3,2", l1: "Rome" } })).toEqual({ points: 0, sur: 2 });
    expect(grade(p, { champs: { n1: "trois" } })).toEqual({ points: 0, sur: 2 });
    // Les anciens documents (sans options, tolérance ni dessin) restent lisibles.
    const ancien = { ...props, zones: [{ id: "z1", page: 0, type: "champ", x: 10, y: 10, l: 180, h: 40, attendu: "x" }] };
    delete (ancien as Record<string, unknown>).dessin;
    expect(schemaDocument.safeParse(ancien).success).toBe(true);
  });

  it("choix multiple : tous les choix justes et seulement eux ; dessin et code corrigés par l'enseignant", () => {
    const zones = [
      { id: "c1", page: 0, type: "choix" as const, x: 0, y: 0, l: 260, h: 120, attendu: "2|4", options: ["1", "2", "3", "4"], tolerance: 0 },
      { id: "d1", page: 0, type: "dessin" as const, x: 0, y: 200, l: 400, h: 260, attendu: "", options: [], tolerance: 0 },
      { id: "k1", page: 0, type: "code" as const, x: 0, y: 500, l: 560, h: 220, attendu: "print(1)", options: [], tolerance: 0 },
    ];
    const p = { ...props, zones };
    expect(grade(p, { champs: { c1: ["4", "2"] } })).toEqual({ points: 1, sur: 1 });
    expect(grade(p, { champs: { c1: ["2"] } })).toEqual({ points: 0, sur: 1 });
    expect(grade(p, { champs: { c1: ["2", "4", "1"] } })).toEqual({ points: 0, sur: 1 });
    // Un choix juste qui n'est plus proposé ne compte pas ; sans choix juste, la zone n'est pas corrigée.
    expect(grade({ ...p, zones: [{ ...zones[0], attendu: "9" }] }, { champs: {} })).toBeNull();
    // Réponses enregistrées : choix cochés, traits de la zone de dessin, code.
    expect(schemaReponseDocument.safeParse({ champs: { c1: ["2", "4"], k1: "for i in range(3):\n    print(i)" }, dessins: { d1: [[10, 10, 50, 60]] } }).success).toBe(true);
    expect(schemaDocument.safeParse(p).success).toBe(true);
  });

  it("texte de la page (PDF) : gardé pour la lecture à voix haute, facultatif pour les anciens documents", () => {
    const avecTexte = { ...props, pages: [{ ...props.pages[0], texte: "Exercice 1 : complète." }] };
    expect(schemaDocument.parse(avecTexte).pages[0].texte).toBe("Exercice 1 : complète.");
    const { texte: _, ...sansTexte } = props.pages[0];
    expect(schemaDocument.parse({ ...props, pages: [sansTexte] }).pages[0].texte).toBe("");
  });

  it("schéma, publication et réponses cachées à l'élève", () => {
    expect(schemaDocument.safeParse(props).success).toBe(true);
    expect(schemaDocument.safeParse({ ...props, zones: [{ ...props.zones[0], page: 3 }] }).success).toBe(false);
    expect(schemaDocument.safeParse({ ...props, pages: [{ ...props.pages[0], chemin: "../secret.png" }] }).success).toBe(false);
    expect(verifier({ ...props, pages: [], zones: [] })).toBe("documentManquant");
    expect(verifier({ ...props, zones: [] })).toBe("aucuneZone");
    expect(masquer(props).zones.every((z) => z.attendu === "")).toBe(true);
  });
});
