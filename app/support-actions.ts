"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { ecrireAuSupport, repondreParLeSupport } from "@/lib/support";
import { PAGE_SUPPORT, PAGE_SUPPORT_PLATEFORME, lireMessageSupport } from "@/lib/support-regles";

/** Le compte connecté écrit au support depuis la page /support. */
export async function ecrireAuSupportAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("support");
  const acces = await autoriserEcriture();
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const message = lireMessageSupport(formData.get("texte"));
  if ("erreur" in message) return { ok: false, message: t(`erreurs.${message.erreur}`) };
  await ecrireAuSupport(acces, message.texte);
  revalidatePath(PAGE_SUPPORT);
  return { ok: true, message: t("envoye") };
}

/** Réponse de l'équipe de Cartabo à un fil. Réservée à l'administration de la plateforme. */
export async function repondreAuFilAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("support");
  const acces = await autoriserEcriture("SUPER_ADMIN");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const filId = formData.get("filId");
  const message = lireMessageSupport(formData.get("texte"));
  if (typeof filId !== "string" || !filId) return { ok: false, message: t("erreurs.formulaire") };
  if ("erreur" in message) return { ok: false, message: t(`erreurs.${message.erreur}`) };
  if (!(await repondreParLeSupport(filId, message.texte))) return { ok: false, message: t("erreurs.introuvable") };
  revalidatePath(PAGE_SUPPORT_PLATEFORME);
  return { ok: true, message: t("envoye") };
}
