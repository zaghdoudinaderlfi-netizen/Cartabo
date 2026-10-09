"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { enregistrerSeance, supprimerSeance } from "@/lib/cahier";
import { lireTravail, nettoyerTexte, type ErreurCahier } from "@/lib/cahier-regles";
import { parserDate } from "@/lib/structure-regles";

// Actions du cahier de textes, réservées à l'enseignant. Chacune repasse par la
// garde (rôle, compte non démo) et ne transmet à lib/cahier.ts que
// l'établissement et l'identifiant du compte connecté.

function texte(formData: FormData, champ: string): string | null {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
}

/** Ajoute une séance, ou modifie celle du champ « id ». */
export async function enregistrerSeanceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("cahier");
  const refus = (erreur: ErreurCahier): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return refus("acces");

  const id = texte(formData, "id");
  const classeId = texte(formData, "classeId");
  const matiereId = texte(formData, "matiereId");
  const date = parserDate(formData.get("date"));
  if (!classeId || !matiereId) return refus("formulaire");
  if (!date) return refus("dateInvalide");

  const contenu = nettoyerTexte(formData.get("contenu"));
  const description = nettoyerTexte(formData.get("travail"));
  if ("erreur" in contenu) return refus(contenu.erreur);
  if ("erreur" in description) return refus(description.erreur);
  // Une date de travail présente mais illisible est une erreur, pas une absence de date.
  const pourLe = parserDate(formData.get("pourLe"));
  if (texte(formData, "pourLe") && !pourLe) return refus("dateInvalide");
  const travail = lireTravail(description.texte, pourLe);
  if ("erreur" in travail) return refus(travail.erreur);

  const resultat = await enregistrerSeance(
    etablissementDe(acces),
    acces.id,
    { classeId, matiereId, date, contenu: contenu.texte, travail: travail.travail },
    id
  );
  if (!resultat.ok) return refus(resultat.erreur);

  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t(id ? "succes.enregistree" : "succes.ajoutee") };
}

export async function supprimerSeanceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("cahier");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const id = texte(formData, "id");
  if (!id) return { ok: false, message: t("erreurs.formulaire") };
  const resultat = await supprimerSeance(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };

  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t("succes.supprimee") };
}
