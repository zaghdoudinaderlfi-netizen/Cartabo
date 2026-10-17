import { describe, expect, it } from "vitest";
import { grade as gradeVF } from "../lib/studio/blocs/vrai-faux/grade";
import { masquer as masquerVF } from "../lib/studio/blocs/vrai-faux/schema";
import { grade as gradeAssociation } from "../lib/studio/blocs/association/grade";
import { masquer as masquerAssociation, verifier as verifierAssociation, type PropsAssociation } from "../lib/studio/blocs/association/schema";
import { grade as gradeOrdre } from "../lib/studio/blocs/ordre/grade";
import { masquer as masquerOrdre, ordreDeDepart, type PropsOrdre } from "../lib/studio/blocs/ordre/schema";
import { grade as gradeImage } from "../lib/studio/blocs/image-legendee/grade";
import { banque, masquer as masquerImage, verifier as verifierImage, type PropsImageLegendee } from "../lib/studio/blocs/image-legendee/schema";
import { dureeSecondes } from "../lib/studio/blocs/minuteur/schema";
import { corriger, validerContenu } from "../lib/studio/blocs/registre";
import { noteAutomatique } from "../lib/studio/devoirs-regles";

const vf = { affirmation: "La Terre est ronde.", vrai: false, justification: true, explication: "Pour l'exemple." };
const asso: PropsAssociation = { consigne: "", gauches: [{ id: "1", texte: "Tunisie", cible: "a" }, { id: "2", texte: "Maroc", cible: "b" }], droites: [{ id: "a", texte: "Tunis" }, { id: "b", texte: "Rabat" }, { id: "c", texte: "Paris" }] };
const ordre: PropsOrdre = { consigne: "", elements: ["1", "2", "3", "4"].map((id) => ({ id, texte: `Étape ${id}` })) };
const image: PropsImageLegendee = { chemin: "studio/e1/c1/0b8f2d4e-1c3a-4b5d-9e6f-7a8b9c0d1e2f.png", alt: "Un cœur", consigne: "", zones: [{ id: "r1", x: 20, y: 30, etiquette: "Oreillette" }, { id: "r2", x: 60, y: 70, etiquette: "Ventricule" }], intrus: ["Poumon"] };

describe("studio : vrai / faux", () => {
  it("1 point pour la bonne réponse, 0 sinon ou sans réponse ; la réponse n'est pas envoyée à l'élève", () => {
    expect(gradeVF(vf, { valeur: false, justification: "" })).toEqual({ points: 1, sur: 1 });
    expect(gradeVF(vf, { valeur: true, justification: "" })).toEqual({ points: 0, sur: 1 });
    expect(gradeVF(vf, { valeur: null, justification: "" })).toEqual({ points: 0, sur: 1 });
    expect(masquerVF(vf)).toMatchObject({ vrai: true, explication: "" });
    expect(masquerVF({ ...vf, vrai: true }).vrai).toBe(true);
  });
});

describe("studio : association", () => {
  it("un point par élément bien relié ; les intrus ne comptent pas", () => {
    expect(gradeAssociation(asso, { liens: { "1": "a", "2": "b" } })).toEqual({ points: 2, sur: 2 });
    expect(gradeAssociation(asso, { liens: { "1": "a", "2": "c" } })).toEqual({ points: 1, sur: 2 });
    expect(gradeAssociation(asso, { liens: {} })).toEqual({ points: 0, sur: 2 });
  });
  it("pour l'élève : aucune cible ; publication refusée sans correspondance", () => {
    expect(masquerAssociation(asso).gauches.every((g) => g.cible === "")).toBe(true);
    expect([...masquerAssociation(asso).droites].map((d) => d.id).sort()).toEqual(["a", "b", "c"]);
    expect(verifierAssociation(asso)).toBeNull();
    expect(verifierAssociation({ ...asso, gauches: [{ id: "1", texte: "x", cible: "zz" }, asso.gauches[1]] })).toBe("sansCible");
  });
});

describe("studio : remettre dans l'ordre", () => {
  it("un point par élément à sa place", () => {
    expect(gradeOrdre(ordre, { ordre: ["1", "2", "3", "4"] })).toEqual({ points: 4, sur: 4 });
    expect(gradeOrdre(ordre, { ordre: ["2", "1", "3", "4"] })).toEqual({ points: 2, sur: 4 });
    expect(gradeOrdre(ordre, { ordre: [] })).toEqual({ points: 0, sur: 4 });
  });
  it("l'ordre de départ n'est jamais déjà juste, et le bon ordre n'est pas envoyé à l'élève", () => {
    for (const graine of ["a", "b", "c", "d", "e", "f"]) {
      const depart = ordreDeDepart(ordre.elements, graine).map((e) => e.id);
      expect(depart).not.toEqual(["1", "2", "3", "4"]);
      expect([...depart].sort()).toEqual(["1", "2", "3", "4"]);
    }
    expect(masquerOrdre(ordre).elements.map((e) => e.id)).not.toEqual(["1", "2", "3", "4"]);
  });
});

describe("studio : image légendée", () => {
  it("un point par repère bien étiqueté (majuscules ignorées)", () => {
    expect(gradeImage(image, { etiquettes: { r1: "oreillette", r2: "Ventricule" } })).toEqual({ points: 2, sur: 2 });
    expect(gradeImage(image, { etiquettes: { r1: "Poumon" } })).toEqual({ points: 0, sur: 2 });
  });
  it("étiquettes proposées, réponses cachées, publication", () => {
    expect([...banque(image)].sort()).toEqual(["Oreillette", "Poumon", "Ventricule"]);
    const m = masquerImage(image);
    expect(m.zones.every((z) => z.etiquette === "")).toBe(true);
    expect([...banque(m)].sort()).toEqual(["Oreillette", "Poumon", "Ventricule"]);
    expect(verifierImage(image)).toBeNull();
    expect(verifierImage({ ...image, zones: [] })).toBe("aucuneZone");
  });
});

describe("studio : minuteur et registre", () => {
  it("tiers-temps : ×4/3", () => {
    expect(dureeSecondes(9, false)).toBe(540);
    expect(dureeSecondes(9, true)).toBe(720);
  });
  it("les nouveaux outils passent la validation et la note préremplie", () => {
    const contenu = [
      { id: "v", type: "vrai-faux", version: 1, props: vf },
      { id: "a", type: "association", version: 1, props: asso },
      { id: "o", type: "ordre", version: 1, props: ordre },
      { id: "i", type: "image-legendee", version: 1, props: image },
      { id: "m", type: "minuteur", version: 1, props: { titre: "", minutes: 5 } },
    ];
    expect(validerContenu(contenu).ok).toBe(true);
    expect(corriger(contenu[2], { ordre: ["1", "2", "3", "4"] })).toEqual({ points: 4, sur: 4 });
    expect(corriger(contenu[0], { valeur: "oui" })).toBeNull();
    expect(noteAutomatique(contenu, { v: { valeur: false, justification: "" } })).toMatchObject({ points: 1, sur: 1 + 2 + 4 + 2 });
  });
});
