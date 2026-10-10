"use server";

import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { reinitialiserParEnseignant } from "@/lib/comptes";
import { enteteFiches } from "@/lib/envoi-acces";

/**
 * Nouveau mot de passe provisoire pour un élève d'une classe de l'enseignant,
 * avec sa fiche à imprimer. L'enseignant n'agit sur aucun autre compte (lib/comptes.ts).
 */
export async function reinitialiserParEnseignantAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("comptes");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const etablissementId = etablissementDe(acces);

  const id = formData.get("id");
  if (typeof id !== "string" || !id) return { ok: false, message: t("erreurs.formulaire") };
  const resultat = await reinitialiserParEnseignant(etablissementId, acces.id, id);
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };

  return { ok: true, message: t("succes.reinitialise"), acces: [resultat.valeur], fiche: await enteteFiches(etablissementId) };
}
