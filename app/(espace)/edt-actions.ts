"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { ajouterCreneau, supprimerCreneau } from "@/lib/edt";
import { lireCreneau } from "@/lib/edt-regles";

// Emploi du temps : seule la direction le règle. L'établissement vient du
// compte connecté, jamais du formulaire.

function partout() {
  for (const espace of ["/direction", "/enseignant", "/eleve", "/parent", "/vie-scolaire"]) revalidatePath(espace, "layout");
}

export async function ajouterCreneauAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("edt");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const saisie = lireCreneau({ enseignementId: formData.get("enseignementId"), jour: formData.get("jour"), heure: formData.get("heure"), duree: formData.get("duree"), salle: formData.get("salle") });
  if (!saisie.ok) return { ok: false, message: t(`erreurs.${saisie.erreur}`) };
  const resultat = await ajouterCreneau(etablissementDe(acces), saisie);
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };
  partout();
  return { ok: true, message: t("ajoute") };
}

export async function supprimerCreneauAction(formData: FormData): Promise<void> {
  const acces = await autoriserEcriture("DIRECTION");
  const id = formData.get("id");
  if (!acces || typeof id !== "string" || !id) return;
  await supprimerCreneau(etablissementDe(acces), id);
  partout();
}
