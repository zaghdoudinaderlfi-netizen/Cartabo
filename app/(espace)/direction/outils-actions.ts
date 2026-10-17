"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { reglerOutilsStudio } from "@/lib/studio/cours";
import { DEFINITIONS } from "@/lib/studio/blocs/registre";

/** Outils du studio activés ou désactivés par la direction : une case par outil du registre. */
export async function reglerOutilsStudioAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("studio.outils");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurAcces") };
  // Chaque outil connu prend l'état de sa case ; rien d'autre n'est enregistré.
  const outils = Object.fromEntries(DEFINITIONS.map((d) => [d.meta.type, formData.get(`outil-${d.meta.type}`) === "1"]));
  await reglerOutilsStudio(etablissementDe(acces), outils);
  revalidatePath("/", "layout");
  return { ok: true, message: t("enregistre") };
}
