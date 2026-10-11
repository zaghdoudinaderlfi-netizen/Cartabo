"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import type { EtatAction } from "@/components/structure/formulaire-action";
import {
  baremeDeLEvaluation,
  creerEvaluation,
  destinatairesDesNotes,
  enregistrerNotes,
  modifierEvaluation,
  supprimerEvaluation,
  type NotesEnregistrees,
} from "@/lib/notes";
import { lireFeuilleDeNotes, nettoyerTitre, parserBareme, type ErreurNotes } from "@/lib/notes-regles";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { parserDate } from "@/lib/structure-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";

// Actions des notes, réservées à l'enseignant. Chacune repasse par la garde
// (rôle, compte non démo) et ne transmet à lib/notes.ts que l'établissement et
// l'identifiant du compte connecté.

function texte(formData: FormData, champ: string): string | null {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
}

/** Garde commune : traducteur, refus traduit et compte enseignant (ou null). */
async function preparer() {
  const t = await getTranslations("notes");
  const refus = (erreur: ErreurNotes): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  return { t, refus, acces };
}

/** Titre, date et barème d'une évaluation, lus dans le formulaire. */
function lireEvaluation(formData: FormData) {
  const titre = nettoyerTitre(formData.get("titre"));
  if ("erreur" in titre) return titre;
  const date = parserDate(formData.get("date"));
  if (!date) return { erreur: "dateInvalide" as const };
  const bareme = parserBareme(formData.get("bareme"));
  if (bareme === null) return { erreur: "baremeInvalide" as const };
  return { titre: titre.titre, date, bareme, typeId: texte(formData, "typeId") };
}

export async function creerEvaluationAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await preparer();
  if (!acces) return refus("acces");

  const classeId = texte(formData, "classeId");
  const matiereId = texte(formData, "matiereId");
  if (!classeId || !matiereId) return refus("formulaire");
  const saisie = lireEvaluation(formData);
  if ("erreur" in saisie) return refus(saisie.erreur);

  const resultat = await creerEvaluation(etablissementDe(acces), acces.id, { classeId, matiereId, ...saisie });
  if (!resultat.ok) return refus(resultat.erreur);

  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t("succes.creee") };
}

export async function modifierEvaluationAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await preparer();
  if (!acces) return refus("acces");

  const id = texte(formData, "id");
  if (!id) return refus("formulaire");
  const saisie = lireEvaluation(formData);
  if ("erreur" in saisie) return refus(saisie.erreur);

  const resultat = await modifierEvaluation(etablissementDe(acces), acces.id, id, saisie);
  if (!resultat.ok) return refus(resultat.erreur);

  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t("succes.enregistree") };
}

export async function supprimerEvaluationAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await preparer();
  if (!acces) return refus("acces");

  const id = texte(formData, "id");
  if (!id) return refus("formulaire");
  const resultat = await supprimerEvaluation(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);

  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t("succes.supprimee") };
}

/** Prévient l'élève et ses parents, chacun dans sa langue, sans citer la note. */
async function prevenir(etablissementId: string, { matiereId, titre, nouveaux }: NotesEnregistrees) {
  try {
    const [destinataires, matiere] = await Promise.all([
      destinatairesDesNotes(etablissementId, nouveaux),
      prisma.matiere.findFirst({ where: { id: matiereId, etablissementId }, select: { nom: true, nomAr: true } }),
    ]);
    if (!matiere) return;

    for (const d of destinataires) {
      const langue = d.langue === "AR" ? "ar" : "fr";
      const t = await getTranslations({ locale: langue, namespace: "notif.note" });
      const nom = nomLocalise(langue, matiere);
      const eleve = d.enfant ? nomCompletLocalise(langue, d.enfant) : "";
      // Un lien par matière : plusieurs notes publiées d'affilée se regroupent (« 3 nouvelles notes en SNT »).
      const lien = d.enfant ? `/parent/notes?enfant=${d.enfant.id}&matiere=${matiereId}` : `/eleve/notes?matiere=${matiereId}`;
      await notify([d.id], {
        type: "NOTE",
        titre: d.enfant ? t("parent", { matiere: nom, eleve }) : t("eleve", { matiere: nom }),
        titreGroupe: (nombre) => (d.enfant ? t("groupeParent", { nombre, matiere: nom, eleve }) : t("groupeEleve", { nombre, matiere: nom })),
        corps: titre,
        lien,
      });
    }
  } catch (e) {
    console.error("Notification de note non envoyée :", e);
  }
}

export async function enregistrerNotesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await preparer();
  if (!acces) return refus("acces");
  const etablissementId = etablissementDe(acces);

  const evaluationId = texte(formData, "evaluationId");
  if (!evaluationId) return refus("formulaire");
  // Le barème vient de la base, pas du formulaire.
  const bareme = await baremeDeLEvaluation(etablissementId, acces.id, evaluationId);
  if (bareme === null) return refus("introuvable");

  const feuille = lireFeuilleDeNotes(formData.entries(), bareme);
  if ("erreur" in feuille) return refus(feuille.erreur);

  const resultat = await enregistrerNotes(etablissementId, acces.id, evaluationId, feuille.lignes, feuille.vides);
  if (!resultat.ok) return refus(resultat.erreur);

  await prevenir(etablissementId, resultat.valeur);
  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t("succes.notes") };
}
