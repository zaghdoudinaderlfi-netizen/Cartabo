"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { reglerAmenagements } from "@/lib/amenagements";
import { lireTypes } from "@/lib/amenagements-regles";

/** L'enseignant valide les aménagements d'un élève de ses classes : ceux qui sont cochés, et eux seuls. */
export async function reglerAmenagementsAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("amenagements");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const eleveId = formData.get("eleveId");
  const types = lireTypes(formData.getAll("types"));
  if (typeof eleveId !== "string" || !eleveId || !types) return { ok: false, message: t("erreurs.formulaire") };
  const resultat = await reglerAmenagements(etablissementDe(acces), acces.id, eleveId, types);
  if (!resultat.ok) return { ok: false, message: t("erreurs.introuvable") };

  revalidatePath("/enseignant", "layout");
  revalidatePath("/eleve", "layout");
  return { ok: true, message: t("enregistre") };
}
