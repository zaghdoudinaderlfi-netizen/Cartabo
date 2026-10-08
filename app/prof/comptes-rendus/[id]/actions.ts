"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import {
  noterCompteRendu,
  noterMembreCompteRendu,
  supprimerCompteRendu,
  CompteRenduError,
} from "@/lib/comptes-rendus";

// PROF : tous les dépôts. COLLEGUE : uniquement ceux de ses classes.
async function peutNoter(compteRenduId: string) {
  const acces = await accesProfOuCollegue();
  if (!acces) return false;
  const cr = await prisma.compteRendu.findUnique({
    where: { id: compteRenduId },
    select: { classeId: true },
  });
  return !!cr && peutAccederClasse(acces, cr.classeId);
}

/** Note en étoiles (0-5) donnée par le prof à un dépôt — appelée directement au clic. */
export async function noterCompteRenduAction(id: string, noteEtoiles: number) {
  if (!(await peutNoter(id))) return;

  try {
    await noterCompteRendu(id, noteEtoiles);
  } catch (error) {
    if (error instanceof CompteRenduError) return;
    throw error;
  }

  revalidatePath(`/prof/comptes-rendus/${id}`);
  revalidatePath("/prof/comptes-rendus");
}

/** Note en étoiles (0-5) donnée par le prof à un coéquipier précis d'un dépôt de groupe. */
export async function noterMembreCompteRenduAction(compteRenduId: string, eleveId: string, noteEtoiles: number) {
  if (!(await peutNoter(compteRenduId))) return;

  try {
    await noterMembreCompteRendu(compteRenduId, eleveId, noteEtoiles);
  } catch (error) {
    if (error instanceof CompteRenduError) return;
    throw error;
  }

  revalidatePath(`/prof/comptes-rendus/${compteRenduId}`);
  revalidatePath("/prof/comptes-rendus");
}

/**
 * Supprime un dépôt — appelée depuis la liste et depuis la page de détail.
 * On redirige vers la liste : depuis la page de détail, elle vient de
 * disparaître ; depuis la liste, la redirection la rafraîchit simplement.
 */
export async function supprimerCompteRenduAction(formData: FormData): Promise<void> {
  const acces = await accesProfOuCollegue();
  if (!acces) return;

  const id = formData.get("id");
  if (typeof id !== "string") return;

  const cr = await prisma.compteRendu.findUnique({ where: { id }, select: { classeId: true } });
  if (!cr || !peutAccederClasse(acces, cr.classeId)) return;

  try {
    await supprimerCompteRendu(id);
  } catch (error) {
    if (error instanceof CompteRenduError) return;
    throw error;
  }

  revalidatePath("/prof/comptes-rendus");
  redirect("/prof/comptes-rendus");
}
