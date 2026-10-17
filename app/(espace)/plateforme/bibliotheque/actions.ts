"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { autoriserEcriture } from "@/lib/acces";
import { reglerAcces } from "@/lib/cours-html/bibliotheque";
import { MOTIF_ID_PAGE } from "@/lib/cours-html/catalogue-regles";

// Bibliothèque officielle : l'administrateur de la plateforme ouvre ou ferme
// des pages à des établissements (garde, puis seconde vérification dans lib).

const schema = z.object({
  pages: z.array(z.string().regex(MOTIF_ID_PAGE)).min(1).max(200),
  etablissementIds: z.array(z.string().min(1).max(64)).min(1).max(1000),
  ouvert: z.boolean(),
});

export async function reglerAccesBibliothequeAction(donnees: unknown): Promise<{ ok: boolean }> {
  const acces = await autoriserEcriture("SUPER_ADMIN");
  if (!acces) return { ok: false };
  const lecture = schema.safeParse(donnees);
  if (!lecture.success) return { ok: false };
  await reglerAcces(acces.id, lecture.data.pages, lecture.data.etablissementIds, lecture.data.ouvert);
  revalidatePath("/plateforme/bibliotheque");
  return { ok: true };
}
