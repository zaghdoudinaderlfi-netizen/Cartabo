"use server";

import { z } from "zod";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import { confirmerDepot, enregistrerPreferences, enregistrerReponses, preparerDepot, rendreCopie, retirerDepot, type ErreurDevoir } from "@/lib/studio/devoirs";
import { schemaPreferencesLecture } from "@/lib/studio/types";

// Devoirs du studio, côté élève : réponses (enregistrement automatique),
// fichiers déposés, « Rendre mon travail », réglages de lecture. Chaque
// action repasse par la garde (rôle élève, compte non démo) ; l'élève n'agit
// que sur SA copie d'un devoir de SA classe (lib/studio/devoirs.ts).

type Erreur = ErreurDevoir | "acces" | "formulaire";
type Resultat<T = object> = ({ ok: true } & T) | { ok: false; erreur: Erreur };

const id = z.string().min(1).max(64);

export async function enregistrerReponsesAction(devoirId: unknown, reponses: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ELEVE");
  if (!acces) return { ok: false, erreur: "acces" };
  const lu = id.safeParse(devoirId);
  if (!lu.success) return { ok: false, erreur: "formulaire" };
  return enregistrerReponses(etablissementDe(acces), acces.id, lu.data, reponses);
}

/** Rend la copie ; depuis une page de la bibliothèque, éventuellement avec des coéquipiers de la classe. */
export async function rendreCopieAction(devoirId: unknown, groupe?: unknown): Promise<Resultat<{ ignores?: string[] }>> {
  const acces = await autoriserEcriture("ELEVE");
  if (!acces) return { ok: false, erreur: "acces" };
  const lu = id.safeParse(devoirId);
  const g = z.object({ blocId: z.string().min(1).max(64), coequipiers: z.array(id).max(3) }).optional().safeParse(groupe);
  if (!lu.success || !g.success) return { ok: false, erreur: "formulaire" };
  return rendreCopie(etablissementDe(acces), acces.id, lu.data, g.data);
}

const schemaDepot = z.object({ devoirId: id, blocId: id, nom: z.string().min(1).max(200), taille: z.number().int().min(1) });

export async function preparerDepotAction(donnees: unknown): Promise<Resultat<{ adresse: string; chemin: string; type: string }>> {
  const acces = await autoriserEcriture("ELEVE");
  if (!acces) return { ok: false, erreur: "acces" };
  const lu = schemaDepot.safeParse(donnees);
  if (!lu.success) return { ok: false, erreur: "formulaire" };
  const { devoirId, blocId, nom, taille } = lu.data;
  return preparerDepot(etablissementDe(acces), acces.id, devoirId, blocId, nom, taille);
}

export async function confirmerDepotAction(donnees: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ELEVE");
  if (!acces) return { ok: false, erreur: "acces" };
  const lu = z.object({ devoirId: id, blocId: id, chemin: z.string().min(1).max(240), nom: z.string().min(1).max(200) }).safeParse(donnees);
  if (!lu.success) return { ok: false, erreur: "formulaire" };
  const { devoirId, blocId, chemin, nom } = lu.data;
  return confirmerDepot(etablissementDe(acces), acces.id, devoirId, blocId, chemin, nom);
}

export async function retirerDepotAction(devoirId: unknown, fichierId: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ELEVE");
  if (!acces) return { ok: false, erreur: "acces" };
  const a = id.safeParse(devoirId);
  const b = id.safeParse(fichierId);
  if (!a.success || !b.success) return { ok: false, erreur: "formulaire" };
  return retirerDepot(etablissementDe(acces), acces.id, a.data, b.data);
}

/** Réglages de la barre d'aménagements, gardés pour le compte de l'élève. */
export async function enregistrerPreferencesAction(preferences: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ELEVE");
  if (!acces) return { ok: false, erreur: "acces" };
  const lu = schemaPreferencesLecture.safeParse(preferences);
  if (!lu.success) return { ok: false, erreur: "formulaire" };
  await enregistrerPreferences(acces.id, lu.data);
  return { ok: true };
}
