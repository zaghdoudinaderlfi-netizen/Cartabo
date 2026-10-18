"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import { confirmerCouverture, preparerEnvoiCouverture, retirerCouverture } from "@/lib/couvertures-serveur";

const cle = z.string().min(1).max(80);
type Resultat = { ok: true } | { ok: false; erreur: "droits" | "introuvable" | "stockage" | "taille" | "formulaire" };

/** Adresse d'envoi de la photo de couverture d'une matière ou de l'établissement (direction seulement). */
export async function preparerCouvertureAction(donnees: unknown): Promise<{ ok: true; adresse: string } | Exclude<Resultat, { ok: true }>> {
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, erreur: "droits" };
  const lu = z.object({ cle, taille: z.number().int().positive() }).safeParse(donnees);
  if (!lu.success) return { ok: false, erreur: "formulaire" };
  return preparerEnvoiCouverture(etablissementDe(acces), lu.data.cle, lu.data.taille);
}

export async function confirmerCouvertureAction(donnees: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, erreur: "droits" };
  const lu = z.object({ cle }).safeParse(donnees);
  if (!lu.success) return { ok: false, erreur: "formulaire" };
  const r = await confirmerCouverture(etablissementDe(acces), lu.data.cle);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function retirerCouvertureAction(donnees: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, erreur: "droits" };
  const lu = z.object({ cle }).safeParse(donnees);
  if (!lu.success) return { ok: false, erreur: "formulaire" };
  const r = await retirerCouverture(etablissementDe(acces), lu.data.cle);
  if (r.ok) revalidatePath("/", "layout");
  return r;
}
