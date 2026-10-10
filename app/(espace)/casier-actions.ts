"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { commenterDepot, enregistrerCasier, enregistrerFichierDepot, enregistrerMessage, ouvrirCasier, preparerDepot, supprimerCasier, supprimerFichierDepot } from "@/lib/casier";
import { lireCasier, lireMessage, type ErreurCasier } from "@/lib/casier-regles";
import { lireFichier } from "@/lib/cours-regles";

// Actions du casier. Celles de l'enseignant (ouvrir, fermer, supprimer,
// commenter) et celles de l'élève (déposer, retirer, écrire un message)
// repassent chacune par la garde de leur rôle (compte non démo) et ne
// transmettent à lib/casier.ts que l'établissement et le compte connecté.

const identifiant = (formData: FormData, champ: string) => {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur ? valeur : null;
};

async function contexte(role: "ENSEIGNANT" | "ELEVE") {
  const t = await getTranslations("casier");
  const refus = (erreur: ErreurCasier) => ({ ok: false as const, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture(role);
  return { t, refus, acces };
}

/** Ouvre un casier, ou modifie celui du champ « id ». */
export async function enregistrerCasierAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte("ENSEIGNANT");
  if (!acces) return refus("acces");
  const matiereId = identifiant(formData, "matiereId");
  if (!matiereId) return refus("formulaire");
  const lecture = lireCasier({ titre: formData.get("titre"), consigne: formData.get("consigne"), pourLe: formData.get("pourLe") });
  if ("erreur" in lecture) return refus(lecture.erreur);
  const classeIds = formData.getAll("classeId").filter((v): v is string => typeof v === "string" && v !== "");
  const id = identifiant(formData, "id");
  const resultat = await enregistrerCasier(etablissementDe(acces), acces.id, { ...lecture.casier, id, matiereId, classeIds });
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(id ? "casier.modifie" : "casier.ouvertOk") };
}

/** Ferme un casier (champ « ouvert » à « non »), ou le rouvre. */
export async function ouvrirCasierAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte("ENSEIGNANT");
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const ouvert = formData.get("ouvert") === "oui";
  const resultat = await ouvrirCasier(etablissementDe(acces), acces.id, id, ouvert);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t(ouvert ? "casier.rouvertOk" : "casier.fermeOk") };
}

/** Supprime un casier, puis ramène à la liste des casiers de la matière. */
export async function supprimerCasierAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { refus, acces } = await contexte("ENSEIGNANT");
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  const matiereId = identifiant(formData, "matiereId");
  if (!id || !matiereId) return refus("formulaire");
  const resultat = await supprimerCasier(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  redirect(`/enseignant/matieres/${encodeURIComponent(matiereId)}/casier`);
}

/** Laisse un mot sur le dépôt d'un élève. */
export async function commenterDepotAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte("ENSEIGNANT");
  if (!acces) return refus("acces");
  const depotId = identifiant(formData, "depotId");
  if (!depotId) return refus("formulaire");
  const lecture = lireMessage(formData.get("commentaire"));
  if ("erreur" in lecture) return refus(lecture.erreur);
  const resultat = await commenterDepot(etablissementDe(acces), acces.id, depotId, lecture.message);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("depots.commentaireEnregistre") };
}

// ── Élève ──

type EnvoiPrepare = { ok: true; adresse: string; chemin: string; type: string } | { ok: false; message: string };

/** Étape 1 du dépôt : vérifie le fichier annoncé et rend l'adresse signée où le déposer. */
export async function preparerDepotAction(casierId: string, nom: string, taille: number): Promise<EnvoiPrepare> {
  const { refus, acces } = await contexte("ELEVE");
  if (!acces) return refus("acces");
  if (typeof casierId !== "string" || !casierId) return refus("formulaire");
  const lecture = lireFichier({ nom, taille });
  if ("erreur" in lecture) return refus(lecture.erreur === "formulaire" ? "formulaire" : lecture.erreur === "fichierNom" ? "fichierNom" : lecture.erreur === "fichierFormat" ? "fichierFormat" : "fichierTaille");
  const resultat = await preparerDepot(etablissementDe(acces), acces.id, casierId, lecture.fichier);
  return resultat.ok ? resultat : refus(resultat.erreur);
}

/** Étape 2 du dépôt : enregistre le fichier déposé, après l'avoir relu dans le stockage. */
export async function enregistrerDepotAction(casierId: string, chemin: string, nom: string): Promise<{ ok: boolean; message: string }> {
  const { t, refus, acces } = await contexte("ELEVE");
  if (!acces) return refus("acces");
  if (typeof casierId !== "string" || !casierId) return refus("formulaire");
  const lecture = lireFichier({ nom, taille: 1 }); // seul le nom compte ici : la taille est relue dans le stockage
  if ("erreur" in lecture) return refus("fichierNom");
  const resultat = await enregistrerFichierDepot(etablissementDe(acces), acces.id, casierId, chemin, lecture.fichier.nom);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("eleve.deposeOk") };
}

/** L'élève retire un de ses fichiers. */
export async function supprimerFichierDepotAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte("ELEVE");
  if (!acces) return refus("acces");
  const id = identifiant(formData, "id");
  if (!id) return refus("formulaire");
  const resultat = await supprimerFichierDepot(etablissementDe(acces), acces.id, id);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("eleve.retire") };
}

/** L'élève écrit un message pour accompagner son dépôt. */
export async function enregistrerMessageAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, refus, acces } = await contexte("ELEVE");
  if (!acces) return refus("acces");
  const casierId = identifiant(formData, "casierId");
  if (!casierId) return refus("formulaire");
  const lecture = lireMessage(formData.get("message"));
  if ("erreur" in lecture) return refus(lecture.erreur);
  const resultat = await enregistrerMessage(etablissementDe(acces), acces.id, casierId, lecture.message);
  if (!resultat.ok) return refus(resultat.erreur);
  revalidatePath("/", "layout");
  return { ok: true, message: t("eleve.messageEnregistre") };
}
