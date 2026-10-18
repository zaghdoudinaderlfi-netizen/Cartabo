"use server";

import { revalidatePath } from "next/cache";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import { z } from "zod";
import { corrigerCopie, donnerCours, fermerDevoir, reglerPageDuDevoir, retirerDevoir, type ErreurDevoir } from "@/lib/studio/devoirs";
import { schemaCorrection, schemaDonnerCours } from "@/lib/studio/devoirs-regles";

// Devoirs du studio, côté enseignant : donner un cours à des classes, fermer
// ou retirer un devoir, corriger une copie. Chaque action repasse par la garde
// (rôle, compte non démo) et valide ce qu'elle reçoit (Zod).

type Erreur = ErreurDevoir | "acces" | "formulaire";
type Resultat<T = object> = ({ ok: true } & T) | { ok: false; erreur: Erreur };

export async function donnerCoursAction(donnees: unknown): Promise<Resultat<{ nombre: number }>> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = schemaDonnerCours.safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const resultat = await donnerCours(etablissementDe(acces), acces.id, lecture.data);
  if (resultat.ok) revalidatePath("/enseignant/studio/devoirs");
  return resultat;
}

export async function fermerDevoirAction(devoirId: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  if (typeof devoirId !== "string") return { ok: false, erreur: "formulaire" };
  const resultat = await fermerDevoir(etablissementDe(acces), acces.id, devoirId);
  if (resultat.ok) revalidatePath("/enseignant/studio/devoirs");
  return resultat;
}

export async function retirerDevoirAction(devoirId: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  if (typeof devoirId !== "string") return { ok: false, erreur: "formulaire" };
  const resultat = await retirerDevoir(etablissementDe(acces), acces.id, devoirId);
  if (resultat.ok) revalidatePath("/enseignant/studio/devoirs");
  return resultat;
}

/** Note et commentaire d'une copie ; « rendre » la renvoie corrigée à l'élève. */
export async function corrigerCopieAction(donnees: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = schemaCorrection.safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const resultat = await corrigerCopie(etablissementDe(acces), acces.id, lecture.data);
  if (resultat.ok) revalidatePath("/enseignant/studio/devoirs", "layout");
  return resultat;
}

/** Page de la bibliothèque : corrigé visible, copier-coller permis. */
export async function reglerPageDevoirAction(donnees: unknown): Promise<Resultat> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, erreur: "acces" };
  const lecture = z.object({ devoirId: z.string().min(1).max(64), corrigeVisible: z.boolean().optional(), collageAutorise: z.boolean().optional(), groupe: z.boolean().optional() }).strict().safeParse(donnees);
  if (!lecture.success) return { ok: false, erreur: "formulaire" };
  const { devoirId, ...r } = lecture.data;
  const resultat = await reglerPageDuDevoir(etablissementDe(acces), acces.id, devoirId, r);
  if (resultat.ok) revalidatePath(`/enseignant/studio/devoirs/${devoirId}`);
  return resultat;
}
