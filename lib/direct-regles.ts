// Règles pures du cours à distance en direct (sans base de données), testées
// par tests/direct-regles.test.ts.

export type ErreurDirect = "acces" | "formulaire" | "formule" | "introuvable" | "sansSalle";

/** Un cours que l'enseignant a oublié de terminer se ferme tout seul au bout de cette durée. */
export const DUREE_MAX_COURS_MS = 3 * 3600 * 1000;
/** La page de l'élève donne signe de vie à ce rythme. */
export const BATTEMENT_MS = 30_000;
/**
 * Au-delà, l'élève n'est plus « en ligne » : il reste noté comme ayant rejoint
 * le cours. La marge est large, car un navigateur ralentit les pages laissées
 * en arrière-plan pendant que l'élève est dans la salle de visioconférence.
 */
export const SEUIL_EN_LIGNE_MS = 150_000;
/** L'écran de l'enseignant se met à jour à ce rythme. */
export const RAFRAICHISSEMENT_MS = 5_000;

/** Un cours est en cours tant qu'il n'est pas terminé et que sa durée maximale n'est pas dépassée. */
export function coursEnCours(cours: { ouvertLe: Date; fermeLe: Date | null }, maintenant: Date): boolean {
  return !cours.fermeLe && maintenant.getTime() - cours.ouvertLe.getTime() < DUREE_MAX_COURS_MS;
}

/** Le même critère, pour une lecture en base. */
export function filtreEnCours(maintenant: Date) {
  return { fermeLe: null, ouvertLe: { gt: new Date(maintenant.getTime() - DUREE_MAX_COURS_MS) } };
}

export type EtatPresence = "enLigne" | "rejoint";

/**
 * Ce que l'enseignant voit d'un cours : qui l'a rejoint, qui est en ligne, et
 * les mains levées dans l'ordre où elles l'ont été. Seuls les élèves de la
 * liste comptent : une présence laissée par un élève qui a quitté la classe
 * est ignorée. Une main reste levée même si la page de l'élève ne répond plus
 * (sur un téléphone, elle s'endort dès qu'il passe dans la salle).
 */
export function rangerLeCours(
  eleveIds: string[],
  presences: { eleveId: string; vuLe: Date; mainLeveeLe: Date | null }[],
  maintenant: Date
): { presences: Record<string, EtatPresence>; mains: string[] } {
  const deLaClasse = new Set(eleveIds);
  const retenues = presences.filter((p) => deLaClasse.has(p.eleveId));
  return {
    presences: Object.fromEntries(
      retenues.map((p) => [p.eleveId, maintenant.getTime() - p.vuLe.getTime() < SEUIL_EN_LIGNE_MS ? "enLigne" : "rejoint"] as const)
    ),
    mains: retenues
      .filter((p) => p.mainLeveeLe)
      .sort((a, b) => a.mainLeveeLe!.getTime() - b.mainLeveeLe!.getTime() || a.eleveId.localeCompare(b.eleveId))
      .map((p) => p.eleveId),
  };
}

export type EtatDuCours = ReturnType<typeof rangerLeCours> & { enCours: boolean };

/** La main d'un élève après un signe de vie : levée (elle garde son heure), baissée, ou inchangée. */
export function mainApres(actuelle: Date | null, demande: boolean | undefined, maintenant: Date): Date | null {
  if (demande === undefined) return actuelle;
  return demande ? (actuelle ?? maintenant) : null;
}
