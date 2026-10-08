"use server";

import { revalidatePath } from "next/cache";
import { estProfOuCollegue } from "@/lib/acces-prof";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CoursError, televerserImageCouverture } from "@/lib/cours";
import { supabaseAdmin, BUCKET_IMAGES_COURS } from "@/lib/supabase";

export async function modifierImageCouvertureAction(
  _prevState: string | undefined,
  formData: FormData
): Promise<string | undefined> {
  const session = await auth();
  if ((!session?.user || !estProfOuCollegue(session.user.role))) return "Accès réservé aux professeurs.";

  const coursId = formData.get("coursId");
  if (typeof coursId !== "string") return "Formulaire invalide.";

  const cours = await prisma.cours.findUnique({
    where: { id: coursId },
    select: { id: true, imageCouvertureChemin: true },
  });
  if (!cours) return "Cours introuvable.";

  let imageCouvertureChemin = cours.imageCouvertureChemin;

  // Suppression explicite de l'image
  if (formData.get("supprimerImage") === "on") {
    if (imageCouvertureChemin) {
      await supabaseAdmin.storage.from(BUCKET_IMAGES_COURS).remove([imageCouvertureChemin]);
    }
    imageCouvertureChemin = null;
  }

  // Upload d'une nouvelle image
  const imageFichier = formData.get("imageCouverture");
  if (imageFichier instanceof File && imageFichier.size > 0) {
    try {
      // Supprimer l'ancienne image avant d'uploader la nouvelle
      if (imageCouvertureChemin) {
        await supabaseAdmin.storage.from(BUCKET_IMAGES_COURS).remove([imageCouvertureChemin]);
      }
      imageCouvertureChemin = await televerserImageCouverture(coursId, imageFichier);
    } catch (err) {
      if (err instanceof CoursError) return err.message;
      throw err;
    }
  }

  await prisma.cours.update({
    where: { id: coursId },
    data: { imageCouvertureChemin },
  });

  revalidatePath(`/prof/cours/${coursId}`);
  revalidatePath(`/prof/cours/${coursId}/apercu`);
  revalidatePath("/eleve/cours");
  revalidatePath("/decouvrir/[id]", "page");
  revalidatePath("/");

  return "Enregistré.";
}
