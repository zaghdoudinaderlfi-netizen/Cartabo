"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import { lireFichier } from "@/lib/cours-regles";
import { PAGE_DISCUSSION, classerSignalement, ouvrirDiscussion, preparerEnvoiFichier, repondre, signalerMessage } from "@/lib/messagerie";
import { lireFichiersJoints, lireMotif, lireNouvelleDiscussion, lireTexte } from "@/lib/messagerie-regles";
import { PAGE_MESSAGES } from "@/lib/roles";

const ROLES = ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"] as const;

/** Ouvre une discussion et y envoie le premier message, puis l'affiche. */
export async function ouvrirDiscussionAction(_prev: string | undefined, formData: FormData): Promise<string | undefined> {
  const t = await getTranslations("messagerie.erreurs");
  const acces = await autoriserEcriture(...ROLES);
  if (!acces) return t("acces");

  const joints = lireFichiersJoints(formData.getAll("fichierChemin"), formData.getAll("fichierNom"));
  if (!joints.ok) return t(joints.erreur);
  const saisie = lireNouvelleDiscussion({ objet: formData.get("objet"), texte: formData.get("texte"), destinataires: formData.getAll("destinataires") }, { videPermis: joints.fichiers.length > 0 });
  if (!saisie.ok) return t(saisie.erreur);
  const resultat = await ouvrirDiscussion(acces, saisie, joints.fichiers);
  if (!resultat.ok) return t(resultat.erreur);

  revalidatePath(PAGE_MESSAGES, "layout");
  // Plusieurs discussions créées (une par élève ou par parent) : retour à la liste.
  redirect(resultat.valeur.nombre > 1 ? PAGE_MESSAGES : PAGE_DISCUSSION(resultat.valeur.id));
}

/** Répond dans une discussion. Renvoie "ok" ou un message d'erreur. */
export async function repondreAction(_prev: string | undefined, formData: FormData): Promise<string | undefined> {
  const t = await getTranslations("messagerie.erreurs");
  const acces = await autoriserEcriture(...ROLES);
  if (!acces) return t("acces");

  const discussionId = formData.get("discussionId");
  if (typeof discussionId !== "string" || !discussionId) return t("formulaire");
  const joints = lireFichiersJoints(formData.getAll("fichierChemin"), formData.getAll("fichierNom"));
  if (!joints.ok) return t(joints.erreur);
  const texte = lireTexte(formData.get("texte"), { videPermis: joints.fichiers.length > 0 });
  if (!texte.ok) return t(texte.erreur);
  const resultat = await repondre(acces, discussionId, texte.texte, joints.fichiers);
  if (!resultat.ok) return t(resultat.erreur);

  revalidatePath(PAGE_MESSAGES, "layout");
  return "ok";
}

/** Pièce jointe, étape 1 : vérifie le fichier annoncé et rend une adresse d'envoi signée (enseignants et direction seulement). */
export async function preparerFichierMessageAction(nom: string, taille: number): Promise<{ ok: true; adresse: string; chemin: string; type: string; nom: string } | { ok: false; message: string }> {
  const [t, tc] = await Promise.all([getTranslations("messagerie.erreurs"), getTranslations("cours.erreurs")]);
  const acces = await autoriserEcriture("ENSEIGNANT", "DIRECTION");
  if (!acces) return { ok: false, message: t("fichierRefuse") };
  const lecture = lireFichier({ nom, taille });
  if ("erreur" in lecture) return { ok: false, message: tc(lecture.erreur) };
  const resultat = await preparerEnvoiFichier(acces, lecture.fichier);
  return resultat.ok ? { ...resultat, nom: lecture.fichier.nom } : { ok: false, message: t(resultat.erreur) };
}

/** Signale un message. Renvoie "ok" ou un message d'erreur. */
export async function signalerMessageAction(_prev: string | undefined, formData: FormData): Promise<string | undefined> {
  const t = await getTranslations("messagerie.erreurs");
  const acces = await autoriserEcriture(...ROLES);
  if (!acces) return t("acces");
  const messageId = formData.get("messageId");
  if (typeof messageId !== "string" || !messageId) return t("formulaire");
  const motif = lireMotif(formData.get("motif"));
  if (!motif.ok) return t(motif.erreur);
  const resultat = await signalerMessage(acces, messageId, motif.motif);
  if (!resultat.ok) return t(resultat.erreur);
  revalidatePath(PAGE_MESSAGES, "layout");
  return "ok";
}

/** Classe un signalement traité (direction et vie scolaire). */
export async function classerSignalementAction(formData: FormData): Promise<void> {
  const acces = await autoriserEcriture("DIRECTION", "VIE_SCOLAIRE");
  const id = formData.get("id");
  if (!acces || typeof id !== "string" || !id) return;
  await classerSignalement(acces, id);
  revalidatePath(PAGE_MESSAGES, "layout");
}
