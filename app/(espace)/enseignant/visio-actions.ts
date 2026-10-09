"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { reglerLienVisio } from "@/lib/tableau-de-bord";
import { normaliserLienVisio, type ErreurVisio } from "@/lib/tableau-de-bord-regles";

/** Enregistre ou retire le lien de visioconférence d'un cours de l'enseignant connecté. */
export async function reglerLienVisioAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("tableau.visio");
  const refus = (erreur: ErreurVisio): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return refus("acces");

  const enseignementId = formData.get("enseignementId");
  if (typeof enseignementId !== "string" || !enseignementId) return refus("formulaire");
  const lecture = normaliserLienVisio(formData.get("lien"));
  if ("erreur" in lecture) return refus(lecture.erreur);

  const resultat = await reglerLienVisio(etablissementDe(acces), acces.id, enseignementId, lecture.lien);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(lecture.lien ? "enregistre" : "retire") };
}
