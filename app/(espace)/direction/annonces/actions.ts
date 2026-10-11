"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { publierAnnonce, supprimerAnnonce } from "@/lib/annonces";
import { lireAnnonce } from "@/lib/annonces-regles";

// Annonces de l'établissement, réservées à la direction. Chaque action repasse
// par la garde et ne transmet à lib/annonces.ts que l'établissement du compte.

export async function publierAnnonceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("annonces");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const saisie = lireAnnonce({ titre: formData.get("titre"), texte: formData.get("texte"), cible: formData.get("cible"), priorite: formData.get("priorite"), classeId: formData.get("classeId") });
  if ("erreur" in saisie) return { ok: false, message: t(`erreurs.${saisie.erreur}`) };

  const resultat = await publierAnnonce(etablissementDe(acces), acces.id, saisie);
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };
  revalidatePath("/", "layout");
  return { ok: true, message: t("publiee") };
}

export async function supprimerAnnonceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("annonces");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const id = formData.get("id");
  const resultat = typeof id === "string" && id ? await supprimerAnnonce(etablissementDe(acces), id) : ({ ok: false, erreur: "formulaire" } as const);
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };
  revalidatePath("/", "layout");
  return { ok: true, message: t("supprimee") };
}
