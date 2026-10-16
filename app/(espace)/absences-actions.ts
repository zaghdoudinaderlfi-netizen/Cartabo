"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { definirJustification, definirRemarquesNotifiees, enregistrerAppel, enregistrerAppelParVieScolaire, parentsAPrevenir, signalerAbsence } from "@/lib/absences";
import { lireCreneau } from "@/lib/edt";
import { jourDeLaSemaine } from "@/lib/edt-regles";
import {
  JOURS_DE_CORRECTION,
  formaterHeure,
  lireMarques,
  lireRemarques,
  lireRemarquesNotifiees,
  nettoyerMotif,
  parserHeure,
  type Marque,
  type Remarque,
} from "@/lib/absences-regles";
import { notify } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { parserDate } from "@/lib/structure-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";

// Actions des absences et des retards. Chacune repasse par la garde (rôle,
// compte non démo) et ne transmet à lib/absences.ts que l'établissement et
// l'identifiant du compte connecté, jamais ceux du formulaire.

function texte(formData: FormData, champ: string): string | null {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
}

/** Prévient chaque parent, dans sa langue. Un échec d'envoi n'annule pas l'appel. */
async function prevenirLesParents(
  etablissementId: string,
  nouvelles: Marque[],
  { matiereId, date, heure }: { matiereId: string | null; date: Date; heure: number }
) {
  try {
    const [liens, matiere] = await Promise.all([
      parentsAPrevenir(etablissementId, nouvelles.map((m) => m.eleveId)),
      matiereId ? prisma.matiere.findFirst({ where: { id: matiereId, etablissementId }, select: { nom: true, nomAr: true } }) : null,
    ]);

    for (const lien of liens) {
      const langue = lien.parent.langue === "AR" ? "ar" : "fr";
      const t = await getTranslations({ locale: langue, namespace: "absences.notification" });
      const type = nouvelles.find((m) => m.eleveId === lien.eleveId)!.type;
      const commun = { eleve: nomCompletLocalise(langue, lien.eleve), date: formaterDate(langue, date), heure: formaterHeure(heure) };
      // Sans matière : absence signalée par la vie scolaire.
      const message = matiere
        ? t(type, { ...commun, matiere: nomLocalise(langue, matiere) })
        : t(type === "ABSENCE" ? "ABSENCE_SIGNALEE" : "RETARD_SIGNALE", commun);
      const tn = await getTranslations({ locale: langue, namespace: "notif.absence" });
      // Urgente : le parent la voit en bandeau tant qu'il ne l'a pas lue.
      await notify([lien.parent.id], { type: "ABSENCE", priorite: "URGENTE", titre: tn(type, { eleve: commun.eleve }), corps: message, lien: `/parent/absences?enfant=${lien.eleveId}` });
    }
  } catch (e) {
    console.error("Notification d'absence non envoyée :", e);
  }
}

/**
 * Prévient les parents des remarques notées (types réglés par la direction), dans
 * leur langue. Un échec d'envoi n'annule pas l'appel.
 */
async function prevenirDesRemarques(
  etablissementId: string,
  remarques: Remarque[],
  { matiereId, date, heure }: { matiereId: string; date: Date; heure: number }
) {
  if (remarques.length === 0) return;
  try {
    const [liens, matiere] = await Promise.all([
      parentsAPrevenir(etablissementId, [...new Set(remarques.map((r) => r.eleveId))]),
      prisma.matiere.findFirst({ where: { id: matiereId, etablissementId }, select: { nom: true, nomAr: true } }),
    ]);

    for (const lien of liens) {
      const langue = lien.parent.langue === "AR" ? "ar" : "fr";
      const t = await getTranslations({ locale: langue, namespace: "notif.remarque" });
      const eleve = nomCompletLocalise(langue, lien.eleve);
      const commun = { date: formaterDate(langue, date), heure: formaterHeure(heure), matiere: matiere ? nomLocalise(langue, matiere) : "" };
      for (const r of remarques.filter((x) => x.eleveId === lien.eleveId)) {
        await notify([lien.parent.id], {
          type: "ABSENCE",
          // Punition et exclusion restent en tête de la liste ; le reste est une information.
          priorite: r.type === "PUNITION" || r.type === "EXCLUSION" ? "IMPORTANTE" : "NORMALE",
          titre: t(`titre.${r.type}`, { eleve }),
          corps: r.texte ? t("corpsTexte", { ...commun, texte: r.texte }) : t("corps", commun),
          // Un lien distinct de celui des absences : les deux ne se regroupent pas en une ligne.
          lien: `/parent/absences?enfant=${lien.eleveId}#remarques`,
        });
      }
    }
  } catch (e) {
    console.error("Notification de remarque non envoyée :", e);
  }
}

export async function enregistrerAppelAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("absences");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const etablissementId = etablissementDe(acces);

  const classeId = texte(formData, "classeId");
  const matiereId = texte(formData, "matiereId");
  const date = parserDate(formData.get("date"));
  const heure = parserHeure(formData.get("heure"));
  if (!classeId || !matiereId) return { ok: false, message: t("erreurs.formulaire") };
  if (!date) return { ok: false, message: t("erreurs.dateInvalide") };
  if (heure === null) return { ok: false, message: t("erreurs.heureInvalide") };

  const resultat = await enregistrerAppel(etablissementId, acces.id, {
    classeId,
    matiereId,
    date,
    heure,
    marques: lireMarques(formData.entries()),
    remarques: lireRemarques(formData.entries()),
  });
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`, { jours: JOURS_DE_CORRECTION }) };

  await prevenirLesParents(etablissementId, resultat.valeur.nouvelles, { matiereId, date, heure });
  await prevenirDesRemarques(etablissementId, resultat.valeur.remarquesNouvelles, { matiereId, date, heure });
  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t("succes.appel") };
}

/** Appel d'un créneau de l'emploi du temps, fait ou corrigé par la vie scolaire ou la direction. */
export async function corrigerAppelAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("absences");
  const acces = await autoriserEcriture("VIE_SCOLAIRE", "DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const etablissementId = etablissementDe(acces);

  const creneauId = texte(formData, "creneauId");
  const date = parserDate(formData.get("date"));
  if (!creneauId) return { ok: false, message: t("erreurs.formulaire") };
  if (!date) return { ok: false, message: t("erreurs.dateInvalide") };
  // Le cours vient du créneau, pas du formulaire, et la date doit tomber le jour de ce créneau.
  const creneau = await lireCreneau(etablissementId, creneauId);
  if (!creneau || creneau.jour !== jourDeLaSemaine(date)) return { ok: false, message: t("erreurs.introuvable") };

  const cours = { classeId: creneau.enseignement.classe.id, matiereId: creneau.enseignement.matiere.id, date, heure: creneau.heure };
  const resultat = await enregistrerAppelParVieScolaire(etablissementId, { ...cours, marques: lireMarques(formData.entries()), remarques: lireRemarques(formData.entries()) });
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`, { jours: JOURS_DE_CORRECTION }) };

  await prevenirLesParents(etablissementId, resultat.valeur.nouvelles, cours);
  await prevenirDesRemarques(etablissementId, resultat.valeur.remarquesNouvelles, cours);
  revalidatePath("/vie-scolaire", "layout");
  revalidatePath("/direction", "layout");
  revalidatePath("/enseignant", "layout");
  return { ok: true, message: t("succes.appel") };
}

/** Justifie une absence (champ « justifiee » à 1) ou retire sa justification. */
export async function justifierAbsenceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("absences");
  const acces = await autoriserEcriture("VIE_SCOLAIRE", "DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const id = texte(formData, "id");
  if (!id) return { ok: false, message: t("erreurs.formulaire") };
  const justifiee = formData.get("justifiee") === "1";
  const motif = nettoyerMotif(formData.get("motif"));
  if ("erreur" in motif) return { ok: false, message: t(`erreurs.${motif.erreur}`, { jours: JOURS_DE_CORRECTION }) };

  const resultat = await definirJustification(etablissementDe(acces), acces.id, id, { justifiee, motif: motif.motif });
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`, { jours: JOURS_DE_CORRECTION }) };

  revalidatePath("/vie-scolaire", "layout");
  revalidatePath("/direction", "layout");
  return { ok: true, message: t(justifiee ? "succes.justifiee" : "succes.retiree") };
}

/** Absence ou retard signalé par la vie scolaire ou la direction, hors appel d'un enseignant. */
export async function signalerAbsenceAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("absences");
  const acces = await autoriserEcriture("VIE_SCOLAIRE", "DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const etablissementId = etablissementDe(acces);

  const eleveId = texte(formData, "eleveId");
  const date = parserDate(formData.get("date"));
  const heure = parserHeure(formData.get("heure"));
  const type = formData.get("type") === "RETARD" ? "RETARD" : "ABSENCE";
  if (!eleveId) return { ok: false, message: t("erreurs.formulaire") };
  if (!date) return { ok: false, message: t("erreurs.dateInvalide") };
  if (heure === null) return { ok: false, message: t("erreurs.heureInvalide") };

  const resultat = await signalerAbsence(etablissementId, { eleveId, date, heure, type });
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`, { jours: JOURS_DE_CORRECTION }) };

  if (resultat.valeur.nouvelle) await prevenirLesParents(etablissementId, [{ eleveId, type }], { matiereId: null, date, heure });
  revalidatePath("/vie-scolaire", "layout");
  revalidatePath("/direction", "layout");
  return { ok: true, message: t("succes.signalee") };
}

/** Types de remarque de l'appel dont les parents sont prévenus : réglage de la direction. */
export async function reglerRemarquesNotifieesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("absences");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  await definirRemarquesNotifiees(etablissementDe(acces), lireRemarquesNotifiees(formData.entries()));
  revalidatePath("/direction", "layout");
  return { ok: true, message: t("succes.reglage") };
}
