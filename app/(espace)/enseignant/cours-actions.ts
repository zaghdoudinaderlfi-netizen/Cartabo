"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { deplacerChapitre, deplacerLecon, enregistrerChapitre, enregistrerLecon, publierLecon, supprimerChapitre, supprimerLecon } from "@/lib/cours";
import { lireChapitre, lireLecon, type ErreurCours } from "@/lib/cours-regles";

// Actions des cours par matière, réservées à l'enseignant. Chacune repasse par
// la garde (rôle, compte non démo) et ne transmet à lib/cours.ts que
// l'établissement et l'identifiant du compte connecté.

const identifiant = (formData: FormData, champ: string) => {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
};

async function contexte() {
  const t = await getTranslations("cours");
  const refus = (erreur: ErreurCours): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  return { t, refus, acces };
}

/** Ajoute un chapitre, ou modifie celui du champ « id ». */
export async function enregistrerChapitreAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const matiereId = identifiant(formData, "matiereId");
  if (!matiereId) return refus("formulaire");
  const lecture = lireChapitre(formData.get("titre"));
  if ("erreur" in lecture) return refus(lecture.erreur);
  const classeIds = formData.getAll("classeId").filter((v): v is string => typeof v === "string" && v !== "");

  const id = identifiant(formData, "id");
  const resultat = await enregistrerChapitre(etablissementDe(acces), acces.id, { id, matiereId, titre: lecture.titre, classeIds });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(id ? "chapitre.modifie" : "chapitre.ajoute") };
}

export async function supprimerChapitreAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const resultat = await supprimerChapitre(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("chapitre.supprime") };
}

/** Monte ou descend d'un cran un chapitre ou une leçon (champs « quoi », « id », « sens »). */
export async function deplacerAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  const sens = formData.get("sens");
  const quoi = formData.get("quoi");
  if (!id || (sens !== "monter" && sens !== "descendre") || (quoi !== "chapitre" && quoi !== "lecon")) return refus("formulaire");
  const resultat = await (quoi === "chapitre" ? deplacerChapitre : deplacerLecon)(etablissementDe(acces), acces.id, id, sens);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("deplace") };
}

/** Ajoute une leçon au chapitre du champ « chapitreId », ou modifie celle du champ « id ». Une leçon ajoutée ramène à la liste des chapitres. */
export async function enregistrerLeconAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  const chapitreId = identifiant(formData, "chapitreId");
  const matiereId = identifiant(formData, "matiereId");
  if (!chapitreId || !matiereId) return refus("formulaire");
  const lecture = lireLecon({ titre: formData.get("titre"), contenu: formData.get("contenu"), lien: formData.get("lien"), video: formData.get("video"), publiee: formData.get("publiee") });
  if ("erreur" in lecture) return refus(lecture.erreur);

  const resultat = await enregistrerLecon(etablissementDe(acces), acces.id, { ...lecture.lecon, id, chapitreId });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  if (!id) redirect(`/enseignant/matieres/${encodeURIComponent(matiereId)}/cours`);
  return { ok: true, message: t("lecon.modifiee") };
}

/** Publie une leçon (champ « publiee » à « oui »), ou la repasse en brouillon. */
export async function publierLeconAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const publiee = formData.get("publiee") === "oui";
  const resultat = await publierLecon(etablissementDe(acces), acces.id, id, publiee);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(publiee ? "lecon.publieeOk" : "lecon.depublieeOk") };
}

export async function supprimerLeconAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte();
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const resultat = await supprimerLecon(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("lecon.supprimee") };
}
