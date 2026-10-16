// Suivi d'une classe par l'enseignant d'une matière : ce que chaque élève a
// fait des outils proposés (leçons, quiz, documents interactifs, casier, cours
// en direct). Calcul pur, à partir des listes lues par lib/suivi-classe.ts.

const JOUR_MS = 24 * 3600 * 1000;
/** En dessous de ce taux de travaux faits (quiz, documents, casier), l'élève est signalé « à relancer ». */
export const SEUIL_A_RELANCER = 0.5;

export type Activites = {
  lecons: { id: string }[];
  quiz: { id: string }[];
  fiches: { id: string }[];
  casiers: { id: string; pourLe: Date | null }[];
  directs: { id: string }[];
};

export type Traces = {
  lectures: { leconId: string; eleveId: string }[];
  tentatives: { quizId: string; eleveId: string; score: number; total: number }[];
  rendus: { ficheId: string; eleveId: string; rendueLe: Date | null }[];
  depots: { casierId: string; eleveId: string; deposeLe: Date | null }[];
  presences: { coursId: string; eleveId: string }[];
};

export type SuiviEleve = {
  lecons: { lues: number; total: number };
  quiz: { faits: number; total: number; /** Moyenne, en pour cent, du meilleur passage de chaque quiz fait. */ moyenne: number | null };
  fiches: { rendues: number; total: number };
  casier: { deposes: number; total: number; enRetard: number };
  direct: { presents: number; total: number };
  /** Part des travaux faits (quiz, documents, casier) ; null s'il n'y en a aucun. */
  taux: number | null;
  aRelancer: boolean;
};

/** Un dépôt est en retard s'il arrive après la fin du jour annoncé. */
export function estEnRetard(deposeLe: Date | null, pourLe: Date | null): boolean {
  return !!deposeLe && !!pourLe && deposeLe.getTime() >= pourLe.getTime() + JOUR_MS;
}

export function suiviParEleve(eleveIds: string[], activites: Activites, traces: Traces): Map<string, SuiviEleve> {
  const leconIds = new Set(activites.lecons.map((l) => l.id));
  const quizIds = new Set(activites.quiz.map((q) => q.id));
  const ficheIds = new Set(activites.fiches.map((f) => f.id));
  const casiers = new Map(activites.casiers.map((c) => [c.id, c.pourLe]));
  const directIds = new Set(activites.directs.map((d) => d.id));

  const suivi = new Map<string, SuiviEleve>();
  for (const eleveId of eleveIds) {
    // Meilleur passage de chaque quiz.
    const meilleurs = new Map<string, number>();
    for (const t of traces.tentatives) {
      if (t.eleveId !== eleveId || !quizIds.has(t.quizId) || t.total <= 0) continue;
      meilleurs.set(t.quizId, Math.max(meilleurs.get(t.quizId) ?? 0, t.score / t.total));
    }
    const lues = new Set(traces.lectures.filter((l) => l.eleveId === eleveId && leconIds.has(l.leconId)).map((l) => l.leconId));
    const rendues = new Set(traces.rendus.filter((r) => r.eleveId === eleveId && r.rendueLe && ficheIds.has(r.ficheId)).map((r) => r.ficheId));
    const depots = traces.depots.filter((d) => d.eleveId === eleveId && d.deposeLe && casiers.has(d.casierId));
    const presents = new Set(traces.presences.filter((p) => p.eleveId === eleveId && directIds.has(p.coursId)).map((p) => p.coursId));

    const faits = meilleurs.size + rendues.size + depots.length;
    const attendus = quizIds.size + ficheIds.size + casiers.size;
    const taux = attendus > 0 ? faits / attendus : null;
    const scores = [...meilleurs.values()];

    suivi.set(eleveId, {
      lecons: { lues: lues.size, total: leconIds.size },
      quiz: { faits: meilleurs.size, total: quizIds.size, moyenne: scores.length ? Math.round((100 * scores.reduce((a, b) => a + b, 0)) / scores.length) : null },
      fiches: { rendues: rendues.size, total: ficheIds.size },
      casier: { deposes: depots.length, total: casiers.size, enRetard: depots.filter((d) => estEnRetard(d.deposeLe, casiers.get(d.casierId) ?? null)).length },
      direct: { presents: presents.size, total: directIds.size },
      taux,
      aRelancer: taux !== null && taux < SEUIL_A_RELANCER,
    });
  }
  return suivi;
}
