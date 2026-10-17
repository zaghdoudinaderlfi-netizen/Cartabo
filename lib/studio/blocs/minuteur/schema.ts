import { z } from "zod";

// Minuteur : un compte à rebours visible pour une activité (« 10 minutes pour
// l'exercice 2 »). L'élève en tiers-temps a un tiers de temps en plus.
export const schema = z.object({ titre: z.string().max(160), minutes: z.number().int().min(1).max(180) });
export type PropsMinuteur = z.infer<typeof schema>;

export const defaut = (): PropsMinuteur => ({ titre: "", minutes: 10 });

/** Durée pour cet élève, en secondes (×4/3 en tiers-temps). */
export const dureeSecondes = (minutes: number, tiersTemps: boolean) => Math.round(minutes * 60 * (tiersTemps ? 4 / 3 : 1));
