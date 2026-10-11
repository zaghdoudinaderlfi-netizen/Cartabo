"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { enregistrerPreferences } from "@/lib/notifications";
import { TYPES_NOTIFICATION } from "@/lib/notifications-regles";

/** Enregistre les réglages de notification du compte connecté : une case « push » et une case « email » par type. */
export async function reglerNotificationsAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("notifications.prefs");
  const acces = await autoriserEcriture();
  if (!acces) return { ok: false, message: (await getTranslations("annonces"))("erreurs.acces") };

  await enregistrerPreferences(
    acces.id,
    acces.role,
    TYPES_NOTIFICATION.map((type) => ({ type, push: formData.get(`push-${type}`) === "on", email: formData.get(`email-${type}`) === "on" }))
  );
  revalidatePath("/notifications/reglages");
  return { ok: true, message: t("enregistre") };
}
