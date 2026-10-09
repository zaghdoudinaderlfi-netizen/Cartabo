"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { enregistrerRessource, supprimerRessource } from "@/lib/ressources";
import { lireRessource, type ErreurRessource } from "@/lib/ressources-regles";

// Actions des ressources par matière, réservées à l'enseignant. Chacune repasse
// par la garde (rôle, compte non démo) et ne transmet à lib/ressources.ts que
// l'établissement et l'identifiant du compte connecté.

const identifiant = (formData: FormData, champ: string) => {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
};

/** Ajoute une ressource, ou modifie celle du champ « id ». */
export async function enregistrerRessourceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("ressources");
  const refus = (erreur: ErreurRessource): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return refus("acces");

  const matiereId = identifiant(formData, "matiereId");
  if (!matiereId) return refus("formulaire");
  const lecture = lireRessource({ titre: formData.get("titre"), description: formData.get("description"), lien: formData.get("lien") });
  if ("erreur" in lecture) return refus(lecture.erreur);
  const classeIds = formData.getAll("classeId").filter((v): v is string => typeof v === "string" && v !== "");

  const id = identifiant(formData, "id");
  const resultat = await enregistrerRessource(etablissementDe(acces), acces.id, { ...lecture.ressource, id, matiereId, classeIds });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(id ? "modifiee" : "ajoutee") };
}

export async function supprimerRessourceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("ressources");
  const refus = (erreur: ErreurRessource): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return refus("acces");

  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const resultat = await supprimerRessource(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("supprimee") };
}
