"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { accesProfOuCollegue, peutAccederClasse } from "@/lib/acces-prof";
import { ajouterEntreeSuivi, supprimerEntreeSuivi, SuiviOralError } from "@/lib/suivi-oral";

function nombreEntier(formData: FormData, champ: string): number {
  const valeur = formData.get(champ);
  return typeof valeur === "string" ? Number.parseInt(valeur, 10) : NaN;
}

export async function ajouterEntreeSuiviAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const acces = await accesProfOuCollegue();
  if (!acces) {
    return "Accès réservé aux professeurs.";
  }

  const eleveId = formData.get("eleveId");
  const classeId = formData.get("classeId");
  const commentaire = formData.get("commentaire");

  if (typeof eleveId !== "string" || typeof classeId !== "string") {
    return "Formulaire invalide.";
  }

  // Le classeId vient du formulaire : on vérifie la classe RÉELLE de l'élève.
  const eleve = await prisma.user.findUnique({
    where: { id: eleveId, role: "ELEVE" },
    select: { classeId: true },
  });
  if (!eleve || !peutAccederClasse(acces, eleve.classeId)) {
    return "Accès refusé à cette classe.";
  }

  try {
    await ajouterEntreeSuivi({
      eleveId,
      travailFait: nombreEntier(formData, "travailFait"),
      assiduite: nombreEntier(formData, "assiduite"),
      comportement: nombreEntier(formData, "comportement"),
      commentaire: typeof commentaire === "string" ? commentaire : undefined,
    });
  } catch (error) {
    if (error instanceof SuiviOralError) {
      return error.message;
    }
    throw error;
  }

  revalidatePath(`/prof/classes/${classeId}/suivi`);
  revalidatePath(`/prof/classes/${classeId}/suivi/${eleveId}`);
}

export async function supprimerEntreeSuiviAction(formData: FormData) {
  const acces = await accesProfOuCollegue();
  if (!acces) return;

  const id = formData.get("id");
  const classeId = formData.get("classeId");
  const eleveId = formData.get("eleveId");
  if (typeof id !== "string") return;

  const entree = await prisma.entreeSuivi.findUnique({ where: { id }, select: { classeId: true } });
  if (!entree || !peutAccederClasse(acces, entree.classeId)) return;

  await supprimerEntreeSuivi(id);

  if (typeof classeId === "string" && typeof eleveId === "string") {
    revalidatePath(`/prof/classes/${classeId}/suivi`);
    revalidatePath(`/prof/classes/${classeId}/suivi/${eleveId}`);
  }
}
