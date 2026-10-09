"use server";

import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { reinitialiserParVieScolaire } from "@/lib/comptes";
import { enteteFiches } from "@/lib/envoi-acces";

/**
 * Nouveau mot de passe provisoire pour un élève ou un parent, avec sa fiche à
 * imprimer. La vie scolaire n'agit sur aucun autre compte (lib/comptes.ts).
 */
export async function reinitialiserParVieScolaireAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("comptes");
  const acces = await autoriserEcriture("VIE_SCOLAIRE");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const etablissementId = etablissementDe(acces);

  const id = formData.get("id");
  if (typeof id !== "string" || !id) return { ok: false, message: t("erreurs.formulaire") };
  const resultat = await reinitialiserParVieScolaire(etablissementId, acces.id, id);
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };

  return { ok: true, message: t("succes.reinitialise"), acces: [resultat.valeur], fiche: await enteteFiches(etablissementId) };
}
