"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import { regenererCodeInscription, reglerInscriptionClasse } from "@/lib/classes";

async function verifierProf() {
  const session = await auth();
  return (session?.user?.role === "PROF" || session?.user?.role === "COLLEGUE") && !session.user.isDemo;
}

// PROF : toute classe. COLLEGUE : uniquement une classe qui lui est confiée.
async function classeExiste(classeId: unknown): Promise<boolean> {
  if (typeof classeId !== "string") return false;
  const acces = await accesProfOuCollegue();
  if (!acces || !peutAccederClasse(acces, classeId)) return false;
  const classe = await prisma.classe.findUnique({ where: { id: classeId }, select: { id: true } });
  return classe !== null;
}

export async function regenererCodeAction(classeId: string): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  if (!(await classeExiste(classeId))) return "Classe introuvable.";
  await regenererCodeInscription(classeId);
  revalidatePath("/prof/classes");
  revalidatePath("/prof");
}

export async function basculerInscriptionsAction(
  classeId: string,
  ouvertes: boolean
): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  if (!(await classeExiste(classeId))) return "Classe introuvable.";
  await reglerInscriptionClasse(classeId, { inscriptionsOuvertes: ouvertes === true });
  revalidatePath("/prof/classes");
}

// `expiration` : valeur d'un <input type="datetime-local"> déjà convertie en
// ISO (UTC) côté client, ou chaîne vide pour supprimer l'expiration.
export async function definirExpirationAction(
  classeId: string,
  expiration: string
): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  if (!(await classeExiste(classeId))) return "Classe introuvable.";
  let date: Date | null = null;
  if (expiration) {
    date = new Date(expiration);
    if (Number.isNaN(date.getTime())) return "Date invalide.";
  }
  await reglerInscriptionClasse(classeId, { codeExpireLe: date });
  revalidatePath("/prof/classes");
}

// Révoque les sessions de tous les élèves de la classe : toute session ouverte
// avant cet instant est refusée (voir le callback jwt de auth.ts).
export async function deconnecterElevesAction(classeId: string): Promise<string | undefined> {
  if (!(await verifierProf())) return "Accès réservé aux professeurs.";
  if (!(await classeExiste(classeId))) return "Classe introuvable.";
  await prisma.user.updateMany({
    where: { classeId, role: "ELEVE", isDemo: false },
    data: { sessionsRevoqueesLe: new Date() },
  });
}
