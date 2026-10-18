// Tableau de bord d'un devoir du studio : taux de rendu, moyenne, réussite par
// question, élèves en retard, export CSV. Module pur, testé dans
// tests/studio-statistiques.test.ts.
import { definition } from "./blocs/registre";
import { estPageOutillee } from "./blocs/pages";
import { noteAutomatique, validerReponses } from "./devoirs-regles";
import type { ContenuCours } from "./types";

export type CopiePourStats = { statut: "EN_COURS" | "RENDUE" | "CORRIGEE"; reponses: unknown; note: number | null; noteMax: number | null; renduLe: Date | null };
export type ElevePourStats = { id: string; nom: string; copie: CopiePourStats | null };

export type StatQuestion = { blocId: string; type: string; rang: number; libelle: string; reussite: number; copies: number };
export type Statistiques = {
  eleves: number;
  rendues: number;
  /** Rendues / élèves, entre 0 et 1. */
  tauxDeRendu: number;
  /** Moyenne des notes (ramenées sur 20) des copies notées, ou null. */
  moyenneSur20: number | null;
  /** Réussite moyenne (0 à 1) de chaque question corrigée automatiquement, dans l'ordre du cours. */
  questions: StatQuestion[];
  /** Les questions les moins réussies d'abord (au plus 5, réussite < 100 %). */
  plusEchouees: StatQuestion[];
  /** Pas rendu alors que la date limite est passée, ou rendu après. */
  enRetard: { id: string; nom: string; sorte: "nonRendu" | "renduEnRetard" }[];
};

/** Texte court qui désigne une question dans le tableau de bord. */
export function libelleDuBloc(bloc: ContenuCours[number]): string {
  const p = bloc.props as Record<string, unknown>;
  const texte = [p.question, p.affirmation, p.consigne, p.texte, p.titre].find((v) => typeof v === "string" && v.trim()) as string | undefined;
  return (texte ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
}

export function statistiques(contenu: ContenuCours, eleves: ElevePourStats[], dateLimite: Date | null, maintenant: Date): Statistiques {
  const rendues = eleves.filter((e) => e.copie && e.copie.statut !== "EN_COURS");
  const notees = rendues.filter((e) => e.copie!.note != null && e.copie!.noteMax);
  const moyenneSur20 = notees.length ? Math.round((notees.reduce((s, e) => s + (e.copie!.note! / e.copie!.noteMax!) * 20, 0) / notees.length) * 100) / 100 : null;

  // Réussite par question : seulement les blocs corrigés automatiquement, sur les copies rendues.
  const cumul = new Map<string, { total: number; n: number }>();
  for (const e of rendues) {
    const auto = noteAutomatique(contenu, validerReponses(contenu, e.copie!.reponses));
    for (const b of auto.blocs) {
      if (b.points === null || b.sur === 0) continue;
      const c = cumul.get(b.blocId) ?? { total: 0, n: 0 };
      c.total += b.points / b.sur;
      c.n++;
      cumul.set(b.blocId, c);
    }
  }
  let rang = 0;
  const questions: StatQuestion[] = [];
  for (const bloc of contenu) {
    if (!definition(bloc.type)?.schemaReponse) continue;
    rang++;
    const c = cumul.get(bloc.id);
    if (c) questions.push({ blocId: bloc.id, type: bloc.type, rang, libelle: libelleDuBloc(bloc), reussite: Math.round((c.total / c.n) * 1000) / 1000, copies: c.n });
  }
  const plusEchouees = [...questions].filter((q) => q.reussite < 1).sort((a, b) => a.reussite - b.reussite || a.rang - b.rang).slice(0, 5);

  const enRetard: Statistiques["enRetard"] = [];
  if (dateLimite) {
    for (const e of eleves) {
      const rendu = e.copie && e.copie.statut !== "EN_COURS";
      if (!rendu && maintenant > dateLimite) enRetard.push({ id: e.id, nom: e.nom, sorte: "nonRendu" });
      else if (rendu && e.copie!.renduLe && e.copie!.renduLe > dateLimite) enRetard.push({ id: e.id, nom: e.nom, sorte: "renduEnRetard" });
    }
  }

  return { eleves: eleves.length, rendues: rendues.length, tauxDeRendu: eleves.length ? rendues.length / eleves.length : 0, moyenneSur20, questions, plusEchouees, enRetard };
}

const cellule = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  // Une cellule qui commence par = + - @ serait lue comme une formule par un tableur.
  const sur = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(sur) ? `"${sur.replace(/"/g, '""')}"` : sur;
};

/** Export CSV (séparateur « ; » pour les tableurs en français, BOM pour les accents) : une ligne par élève. */
export function versCsv(contenu: ContenuCours, eleves: ElevePourStats[], entetes: { eleve: string; statut: string; renduLe: string; note: string; sur: string; question: (n: number) => string; statuts: Record<"aucune" | "EN_COURS" | "RENDUE" | "CORRIGEE", string> }, formaterDate: (d: Date) => string): string {
  const blocs = contenu.filter((b) => definition(b.type)?.schemaReponse);
  const lignes: (string | number | null)[][] = [[entetes.eleve, entetes.statut, entetes.renduLe, entetes.note, entetes.sur, ...blocs.map((_, i) => entetes.question(i + 1))]];
  for (const e of eleves) {
    const c = e.copie;
    const auto = c ? noteAutomatique(contenu, validerReponses(contenu, c.reponses)) : null;
    const parBloc = new Map(auto?.blocs.map((b) => [b.blocId, b]) ?? []);
    lignes.push([
      e.nom,
      entetes.statuts[c?.statut ?? "aucune"],
      c?.renduLe ? formaterDate(c.renduLe) : "",
      c?.note ?? null,
      c?.noteMax ?? null,
      ...blocs.map((b) => {
        const n = parBloc.get(b.id);
        return c && c.statut !== "EN_COURS" && n && n.points !== null ? `${n.points}/${n.sur}` : "";
      }),
    ]);
  }
  return "﻿" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n") + "\r\n";
}

export type Difficulte = { blocId: string; /** Partie de la page ; null : « Pas compris » sur toute la page. */ partie: string | null; eleves: { id: string; nom: string }[] };

/**
 * Pages de la bibliothèque : les élèves qui ont signalé ne pas avoir compris
 * une partie (bouton sous chaque partie) ou la page entière (avis de fin de
 * page), avec leur nom, copies en cours comprises. Ordre de la page.
 */
export function difficultes(contenu: ContenuCours, eleves: ElevePourStats[]): Difficulte[] {
  const resultat: Difficulte[] = [];
  for (const bloc of contenu.filter(estPageOutillee)) {
    const parPartie = new Map<string | null, { id: string; nom: string }[]>();
    for (const e of eleves) {
      const r = (e.copie?.reponses as Record<string, unknown> | undefined)?.[bloc.id] as { difficultes?: unknown; avis?: unknown } | undefined;
      if (!r) continue;
      const parties = Array.isArray(r.difficultes) ? r.difficultes.filter((p): p is string => typeof p === "string") : [];
      for (const p of r.avis === "NEGATIF" ? [null, ...parties] : parties) parPartie.set(p, [...(parPartie.get(p) ?? []), { id: e.id, nom: e.nom }]);
    }
    const parties = Array.from(parPartie.keys()).sort((a, b) => (a === null ? -1 : b === null ? 1 : a.localeCompare(b, "fr", { numeric: true })));
    for (const partie of parties) resultat.push({ blocId: bloc.id, partie, eleves: parPartie.get(partie)! });
  }
  return resultat;
}
