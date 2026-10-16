"use server";

import { notifierDevoir } from "@/lib/notifications-evenements";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { enregistrerSeance, supprimerSeance } from "@/lib/cahier";
import { enregistrerFichierSeance, preparerEnvoiSeance, supprimerFichierSeance } from "@/lib/cahier-fichiers";
import { lireFichier } from "@/lib/cours-regles";
import { lireExercice, lireTravail, nettoyerTexte, type ErreurCahier } from "@/lib/cahier-regles";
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
  const travail = lireTravail(description.texte, pourLe, lireExercice(formData.get("exercice")));
  if ("erreur" in travail) return refus(travail.erreur);

  const resultat = await enregistrerSeance(
    etablissementDe(acces),
    acces.id,
    { classeId, matiereId, date, contenu: contenu.texte, travail: travail.travail },
    id
  );
  if (!resultat.ok) return refus(resultat.erreur);

  // Devoir donné avec une nouvelle séance : les élèves de la classe sont prévenus.
  // Une séance corrigée ne prévient pas de nouveau.
  if (!id && travail.travail) await notifierDevoir(etablissementDe(acces), { classeId, matiereId, pourLe: travail.travail.pourLe, description: travail.travail.description });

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

// ── Pièces jointes d'une séance (components/cours/envoi-fichier.tsx) ──

type EnvoiPrepare = { ok: true; adresse: string; chemin: string; type: string } | { ok: false; message: string };

/** Étape 1 : vérifie le fichier annoncé et rend l'adresse signée où le déposer. */
export async function preparerPieceJointeAction(seanceId: string, nom: string, taille: number): Promise<EnvoiPrepare> {
  const t = await getTranslations("cours");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  if (typeof seanceId !== "string" || !seanceId) return { ok: false, message: t("erreurs.formulaire") };
  const lecture = lireFichier({ nom, taille });
  if ("erreur" in lecture) return { ok: false, message: t(`erreurs.${lecture.erreur}`) };
  const resultat = await preparerEnvoiSeance(etablissementDe(acces), acces.id, seanceId, lecture.fichier);
  return resultat.ok ? resultat : { ok: false, message: t(resultat.erreur === "introuvable" ? "fichiers.seanceIntrouvable" : `erreurs.${resultat.erreur}`) };
}

/** Étape 2 : enregistre la pièce jointe déposée, après l'avoir relue dans le stockage. */
export async function enregistrerPieceJointeAction(seanceId: string, chemin: string, nom: string): Promise<{ ok: boolean; message: string }> {
  const t = await getTranslations("cours");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  if (typeof seanceId !== "string" || !seanceId) return { ok: false, message: t("erreurs.formulaire") };
  const lecture = lireFichier({ nom, taille: 1 }); // seul le nom compte ici : la taille est relue dans le stockage
  if ("erreur" in lecture) return { ok: false, message: t(`erreurs.${lecture.erreur}`) };
  const resultat = await enregistrerFichierSeance(etablissementDe(acces), acces.id, seanceId, chemin, lecture.fichier.nom);
  if (!resultat.ok) return { ok: false, message: t(resultat.erreur === "introuvable" ? "fichiers.seanceIntrouvable" : `erreurs.${resultat.erreur}`) };
  revalidatePath("/", "layout");
  return { ok: true, message: t("fichiers.ajoute") };
}

export async function supprimerPieceJointeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("cours");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const id = texte(formData, "id");
  if (!id) return { ok: false, message: t("erreurs.formulaire") };
  const resultat = await supprimerFichierSeance(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return { ok: false, message: t("fichiers.seanceIntrouvable") };
  revalidatePath("/", "layout");
  return { ok: true, message: t("fichiers.supprime") };
}
