import { describe, expect, it } from "vitest";
import { correctionVisible, etatDevoir, finDuMinutage, noteAutomatique, peutRepondre, progression, schemaDonnerCours, validerReponses } from "../lib/studio/devoirs-regles";
import { lireReglagesDevoir, schemaPreferencesLecture } from "../lib/studio/types";

const bloc = (id: string, type: string, props: Record<string, unknown>) => ({ id, type, version: 1, props });
const contenu = [
  bloc("t", "titre", { texte: "Réseaux", niveau: 2 }),
  bloc("q", "qcm", { question: "?", choix: [{ id: "a", texte: "HTTP", correct: true }, { id: "b", texte: "FTP", correct: false }], melanger: false, explication: "" }),
  bloc("x", "trous", { texte: "*Tunis* et *Sfax*", majuscules: false, accents: false }),
  bloc("r", "reponse-libre", { consigne: "Expliquez.", format: "longue", bareme: 4 }),
  bloc("d", "depot", { consigne: "Photo.", formats: ["image"], tailleMaxMo: 20, fichiersMax: 1, camera: true, bareme: 2 }),
];

describe("studio : devoirs et copies", () => {
  it("réglages : valeurs par défaut pour les anciens devoirs", () => {
    expect(lireReglagesDevoir({})).toEqual({ mode: "devoir", correction: "apres_correction" });
    expect(lireReglagesDevoir({ dureeMinutes: 30 })).toMatchObject({ mode: "devoir", dureeMinutes: 30 });
    expect(lireReglagesDevoir("piège")).toEqual({ mode: "devoir", correction: "apres_correction" });
    expect(schemaPreferencesLecture.parse({ police: "naskh" }).police).toBe("naskh");
  });

  it("formulaire « Donner à une classe » : au moins une classe, date limite après l'ouverture", () => {
    const base = { coursId: "c", classeIds: ["k"], mode: "devoir", correction: "jamais", ouvertLe: "2026-10-20T08:00:00.000Z", dateLimite: "2026-10-27T08:00:00.000Z", dureeMinutes: null };
    expect(schemaDonnerCours.safeParse(base).success).toBe(true);
    expect(schemaDonnerCours.safeParse({ ...base, classeIds: [] }).success).toBe(false);
    expect(schemaDonnerCours.safeParse({ ...base, dateLimite: "2026-10-19T08:00:00.000Z" }).success).toBe(false);
    expect(schemaDonnerCours.safeParse({ ...base, mode: "public" }).success).toBe(false);
  });

  it("état d'un devoir et droit de répondre (date limite, minutage, tiers-temps)", () => {
    const ouvertLe = new Date("2026-10-20T08:00:00Z");
    const dateLimite = new Date("2026-10-27T08:00:00Z");
    expect(etatDevoir({ ouvertLe, dateLimite }, new Date("2026-10-19T08:00:00Z"))).toBe("aVenir");
    expect(etatDevoir({ ouvertLe, dateLimite }, new Date("2026-10-21T08:00:00Z"))).toBe("ouvert");
    expect(etatDevoir({ ouvertLe, dateLimite }, new Date("2026-10-28T08:00:00Z"))).toBe("ferme");
    expect(etatDevoir({ ouvertLe, dateLimite: null }, new Date("2030-01-01T00:00:00Z"))).toBe("ouvert");

    const debut = new Date("2026-10-21T08:00:00Z");
    expect(finDuMinutage(debut, 30, false)?.toISOString()).toBe("2026-10-21T08:30:00.000Z");
    expect(finDuMinutage(debut, 30, true)?.toISOString()).toBe("2026-10-21T08:40:00.000Z");
    expect(finDuMinutage(debut, undefined, true)).toBeNull();

    const fin = finDuMinutage(debut, 30, false);
    const base = { statut: "EN_COURS" as const, mode: "devoir" as const, etat: "ouvert" as const, finMinutage: fin };
    expect(peutRepondre({ ...base, maintenant: new Date("2026-10-21T08:29:00Z") })).toBe(true);
    expect(peutRepondre({ ...base, maintenant: new Date("2026-10-21T08:31:00Z") })).toBe(false);
    expect(peutRepondre({ ...base, statut: "RENDUE", maintenant: debut })).toBe(false);
    expect(peutRepondre({ ...base, etat: "ferme", maintenant: debut })).toBe(false);
    expect(peutRepondre({ ...base, mode: "lecture", maintenant: debut })).toBe(false);
  });

  it("la correction n'est visible que selon le réglage", () => {
    expect(correctionVisible("apres_correction", "RENDUE")).toBe(false);
    expect(correctionVisible("apres_correction", "CORRIGEE")).toBe(true);
    expect(correctionVisible("apres_rendu", "EN_COURS")).toBe(false);
    expect(correctionVisible("apres_rendu", "RENDUE")).toBe(true);
    expect(correctionVisible("jamais", "CORRIGEE")).toBe(false);
  });

  it("réponses : seuls les blocs à réponse et les réponses bien formées sont gardés", () => {
    const r = validerReponses(contenu, { q: { choisis: ["a"] }, t: { texte: "intrus" }, x: { trous: "pas une liste" }, r: { texte: "Il relie." }, inconnu: { texte: "x" } });
    expect(r).toEqual({ q: { choisis: ["a"] }, r: { texte: "Il relie." } });
    expect(validerReponses(contenu, "n'importe quoi")).toEqual({});
  });

  it("progression et note préremplie (automatique + barème des blocs corrigés à la main)", () => {
    const reponses = { q: { choisis: ["a"] }, x: { trous: ["tunis", "Sousse"] }, r: { texte: "Il relie." } };
    expect(progression(contenu, reponses)).toEqual({ faites: 3, total: 4 });
    const note = noteAutomatique(contenu, reponses);
    // QCM 1/1, trous 1/2, réponse libre 0/4 (à corriger), dépôt 0/2 (à corriger).
    expect(note.points).toBe(2);
    expect(note.sur).toBe(9);
    expect(note.blocs.find((b) => b.blocId === "r")).toEqual({ blocId: "r", points: null, sur: 4 });
    expect(noteAutomatique(contenu, {}).points).toBe(0);
  });
});
