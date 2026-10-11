"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { enregistrerMenus } from "@/lib/cantine";
import { PAGE_CANTINE, joursDeLaSemaine, lireMenu, lundiDe } from "@/lib/cantine-regles";
import { dateIso, parserDate } from "@/lib/structure-regles";

/** Enregistre le menu d'une semaine. Réservé à la direction et à la vie scolaire ; les jours viennent du lundi transmis, jamais du formulaire. */
export async function enregistrerMenusAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("cantine");
  const acces = await autoriserEcriture("DIRECTION", "VIE_SCOLAIRE");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const lundi = parserDate(formData.get("lundi"));
  if (!lundi || lundiDe(lundi).getTime() !== lundi.getTime()) return { ok: false, message: t("erreurs.formulaire") };

  const menus = [];
  for (const date of joursDeLaSemaine(lundi)) {
    const plats = lireMenu(formData.get(`plats-${dateIso(date)}`));
    const platsAr = lireMenu(formData.get(`platsAr-${dateIso(date)}`));
    if ("erreur" in plats) return { ok: false, message: t(`erreurs.${plats.erreur}`) };
    if ("erreur" in platsAr) return { ok: false, message: t(`erreurs.${platsAr.erreur}`) };
    menus.push({ date, plats: plats.texte, platsAr: platsAr.texte });
  }
  await enregistrerMenus(etablissementDe(acces), menus);
  revalidatePath(PAGE_CANTINE);
  return { ok: true, message: t("enregistre") };
}
