import { describe, expect, it } from "vitest";
import { statistiques, versCsv, type ElevePourStats } from "../lib/studio/statistiques";

const contenu = [
  { id: "t", type: "titre", version: 1, props: { texte: "Réseaux", niveau: 2 } },
  { id: "q", type: "qcm", version: 1, props: { question: "Protocole du web ?", choix: [{ id: "a", texte: "HTTP", correct: true }, { id: "b", texte: "FTP", correct: false }], melanger: false, explication: "" } },
  { id: "x", type: "trous", version: 1, props: { texte: "*Tunis* et *Sfax*", majuscules: false, accents: false } },
  { id: "r", type: "reponse-libre", version: 1, props: { consigne: "Expliquez.", format: "longue", bareme: 4 } },
];
const limite = new Date("2026-10-20T08:00:00Z");
const maintenant = new Date("2026-10-21T08:00:00Z");
const rendu = (reponses: unknown, note: number, renduLe = "2026-10-19T10:00:00Z") => ({ statut: "RENDUE" as const, reponses, note, noteMax: 7, renduLe: new Date(renduLe) });
const eleves: ElevePourStats[] = [
  { id: "e1", nom: "Amine", copie: rendu({ q: { choisis: ["a"] }, x: { trous: ["Tunis", "Sfax"] } }, 7) },
  { id: "e2", nom: "Salma", copie: rendu({ q: { choisis: ["b"] }, x: { trous: ["Tunis", "Sousse"] } }, 3.5, "2026-10-20T09:00:00Z") },
  { id: "e3", nom: "Yassine", copie: { statut: "EN_COURS", reponses: { q: { choisis: ["a"] } }, note: null, noteMax: null, renduLe: null } },
  { id: "e4", nom: "Lina", copie: null },
];

describe("studio : tableau de bord d'un devoir", () => {
  it("taux de rendu, moyenne sur 20, réussite par question, questions échouées, retards", () => {
    const s = statistiques(contenu, eleves, limite, maintenant);
    expect(s).toMatchObject({ eleves: 4, rendues: 2, tauxDeRendu: 0.5, moyenneSur20: 15 });
    // QCM : 1 juste sur 2 copies rendues ; trous : (2/2 + 1/2) / 2 = 0,75. La réponse libre n'a pas de correction automatique.
    expect(s.questions.map((q) => [q.blocId, q.rang, q.reussite, q.copies])).toEqual([["q", 1, 0.5, 2], ["x", 2, 0.75, 2]]);
    expect(s.plusEchouees.map((q) => q.blocId)).toEqual(["q", "x"]);
    expect(s.enRetard).toEqual([
      { id: "e2", nom: "Salma", sorte: "renduEnRetard" },
      { id: "e3", nom: "Yassine", sorte: "nonRendu" },
      { id: "e4", nom: "Lina", sorte: "nonRendu" },
    ]);
  });

  it("avant la date limite, personne n'est en retard ; sans copie, pas de moyenne", () => {
    expect(statistiques(contenu, eleves, limite, new Date("2026-10-19T12:00:00Z")).enRetard).toEqual([{ id: "e2", nom: "Salma", sorte: "renduEnRetard" }]);
    expect(statistiques(contenu, [eleves[3]], null, maintenant)).toMatchObject({ rendues: 0, tauxDeRendu: 0, moyenneSur20: null, questions: [], enRetard: [] });
  });

  it("export CSV : une ligne par élève, points par question, cellules protégées", () => {
    const csv = versCsv(contenu, [...eleves, { id: "e5", nom: "=SOMME(A1)", copie: null }], { eleve: "Élève", statut: "Statut", renduLe: "Rendu le", note: "Note", sur: "Sur", question: (n) => `Q${n}`, statuts: { aucune: "Pas ouvert", EN_COURS: "En cours", RENDUE: "Rendu", CORRIGEE: "Corrigé" } }, () => "19/10/2026");
    const lignes = csv.replace(/^﻿/, "").trim().split("\r\n");
    expect(lignes[0]).toBe("Élève;Statut;Rendu le;Note;Sur;Q1;Q2;Q3");
    expect(lignes[1]).toBe("Amine;Rendu;19/10/2026;7;7;1/1;2/2;");
    expect(lignes[2]).toBe("Salma;Rendu;19/10/2026;3.5;7;0/1;1/2;");
    expect(lignes[3]).toBe("Yassine;En cours;;;;;;");
    expect(lignes[5]).toBe("'=SOMME(A1);Pas ouvert;;;;;;");
  });
});
