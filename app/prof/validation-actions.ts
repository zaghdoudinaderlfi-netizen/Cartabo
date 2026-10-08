"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { normaliserTexte } from "@/lib/mots-bloques";

async function verifierProf() {
  const session = await auth();
  return session?.user?.role === "PROF" && !session.user.isDemo;
}

function rafraichir() {
  revalidatePath("/prof");
  revalidatePath("/prof/admin");
  revalidatePath("/prof/classes");
}

export async function validerEleveAction(eleveId: string): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  if (typeof eleveId !== "string") return "Élève introuvable.";
  await prisma.user.updateMany({
    where: { id: eleveId, role: "ELEVE", statut: "EN_ATTENTE" },
    data: { statut: "VALIDE" },
  });
  rafraichir();
}

// Le refus supprime le compte — uniquement s'il est encore en attente, pour
// qu'un clic tardif ne supprime jamais un élève déjà validé.
export async function refuserEleveAction(eleveId: string): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  if (typeof eleveId !== "string") return "Élève introuvable.";
  await prisma.user.deleteMany({
    where: { id: eleveId, role: "ELEVE", statut: "EN_ATTENTE" },
  });
  rafraichir();
}

export async function toutValiderAction(classeId?: string): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  await prisma.user.updateMany({
    where: {
      role: "ELEVE",
      statut: "EN_ATTENTE",
      isDemo: false,
      ...(typeof classeId === "string" ? { classeId } : {}),
    },
    data: { statut: "VALIDE" },
  });
  rafraichir();
}

export async function ajouterMotBloqueAction(mot: string): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  const propre = typeof mot === "string" ? normaliserTexte(mot) : "";
  if (propre.length < 3) return "Mot trop court (3 caractères minimum).";
  await prisma.motBloque.upsert({ where: { mot: propre }, update: {}, create: { mot: propre } });
  revalidatePath("/prof");
}

export async function retirerMotBloqueAction(id: string): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  if (typeof id !== "string") return "Mot introuvable.";
  await prisma.motBloque.deleteMany({ where: { id } });
  revalidatePath("/prof");
}
