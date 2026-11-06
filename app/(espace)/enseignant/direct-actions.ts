"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { baisserMains, demarrerCours, suiviDuCours, terminerCours } from "@/lib/direct";
import { admettreLiveKit, couperLesMicros, fermerLaSalle, reglerSalleDAttente } from "@/lib/livekit";
import { notifierCoursEnDirect } from "@/lib/notifications-evenements";
import type { ErreurDirect } from "@/lib/direct-regles";

const identifiant = (valeur: unknown) => (typeof valeur === "string" && valeur ? valeur : null);

/** Ouvre un cours en direct pour un cours de l'enseignant connecté. */
export async function demarrerCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("direct");
  const refus = (erreur: ErreurDirect): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return refus("acces");
  const enseignementId = identifiant(formData.get("enseignementId"));
  if (!enseignementId) return refus("formulaire");

  const resultat = await demarrerCours(etablissementDe(acces), acces.id, enseignementId);
  if (!resultat.ok) return refus(resultat.erreur);
  // Les élèves de la classe sont prévenus (sur leur téléphone aussi) quand le cours s'ouvre.
  const prevenus = resultat.nouveau ? await notifierCoursEnDirect(etablissementDe(acces), resultat.coursId) : null;
  revalidatePath("/", "layout");
  return { ok: true, message: prevenus === null ? t("demarre") : t("demarrePrevenus", { n: prevenus }) };
}

/** Termine un cours en direct de l'enseignant connecté. */
export async function terminerCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("direct");
  const refus = (erreur: ErreurDirect): EtatAction => ({ ok: false, message: t(`erreurs.${erreur}`) });
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return refus("acces");
  const coursId = identifiant(formData.get("coursId"));
  if (!coursId) return refus("formulaire");

  const resultat = await terminerCours(etablissementDe(acces), acces.id, coursId);
  if (!resultat.ok) return refus(resultat.erreur);
  // La salle de la classe virtuelle se ferme avec le cours : tout le monde en sort.
  await fermerLaSalle(coursId);
  revalidatePath("/", "layout");
  return { ok: true, message: t("termine") };
}

/** Baisse la main d'un élève, ou toutes les mains (eleveId nul), dans un cours de l'enseignant connecté. Appelée par l'écran de suivi. */
export async function baisserMainsAction(coursId: string, eleveId: string | null): Promise<boolean> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces || typeof coursId !== "string" || (eleveId !== null && typeof eleveId !== "string")) return false;
  return (await baisserMains(etablissementDe(acces), acces.id, coursId, eleveId)).ok;
}

/** Montre à la classe d'un cours en direct un document interactif de l'enseignant (champ « ficheId » vide : plus aucun). */
export async function montrerFicheAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("direct");
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces) return { ok: false, message: t("erreurs.acces") };
  const coursId = identifiant(formData.get("coursId"));
  if (!coursId) return { ok: false, message: t("erreurs.formulaire") };
  const ficheId = identifiant(formData.get("ficheId"));
  const { montrerFiche } = await import("@/lib/direct-tableau");
  const resultat = await montrerFiche(etablissementDe(acces), acces.id, coursId, ficheId);
  if (!resultat.ok) return { ok: false, message: t(resultat.erreur === "formule" ? "erreurs.formule" : "erreurs.introuvable") };
  revalidatePath("/", "layout");
  return { ok: true, message: t(ficheId ? "tableau.montreOk" : "tableau.retireOk") };
}

/** Coupe le micro de tous les élèves de la classe virtuelle d'un cours en direct de l'enseignant connecté. */
export async function couperMicrosAction(coursId: string): Promise<boolean> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces || typeof coursId !== "string") return false;
  const suivi = await suiviDuCours(etablissementDe(acces), acces.id, coursId);
  if (!suivi?.etat.enCours) return false;
  await couperLesMicros(coursId);
  return true;
}

/** Démarre le cours d'une classe (ou reprend celui déjà ouvert) et entre dans sa classe virtuelle. */
export async function demarrerEtEntrerAction(formData: FormData): Promise<void> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  const enseignementId = identifiant(formData.get("enseignementId"));
  if (!acces || !enseignementId) return;
  const resultat = await demarrerCours(etablissementDe(acces), acces.id, enseignementId);
  if (!resultat.ok) return;
  const prevenus = resultat.nouveau ? await notifierCoursEnDirect(etablissementDe(acces), resultat.coursId) : null;
  revalidatePath("/", "layout");
  // Le prof voit combien d'élèves ont été prévenus (0 : personne dans cette classe).
  redirect(`/enseignant/direct/${resultat.coursId}${prevenus === null ? "" : `?prevenus=${prevenus}`}`);
}

/** Phase 3 : le cours du studio à projeter dans la classe virtuelle (version complète pour le prof, version sans réponses pour les élèves). */
export async function projeterCoursAction(coursEnDirectId: string, coursStudioId: string) {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces || typeof coursEnDirectId !== "string" || typeof coursStudioId !== "string") return null;
  const { coursPourLeDirect } = await import("@/lib/direct-studio");
  return coursPourLeDirect(etablissementDe(acces), acces.id, coursEnDirectId, coursStudioId);
}

/** Phase 4 : active ou coupe la salle d'attente de la classe virtuelle (couper fait entrer ceux qui attendent). */
export async function reglerAttenteAction(coursId: string, attente: boolean): Promise<boolean> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces || typeof coursId !== "string" || typeof attente !== "boolean") return false;
  if (!(await suiviDuCours(etablissementDe(acces), acces.id, coursId))?.etat.enCours) return false;
  return reglerSalleDAttente(coursId, attente);
}

/** Phase 4 : fait entrer un élève qui attend (identite « eleve-… ») ou tous (null). */
export async function admettreAction(coursId: string, identite: string | null): Promise<boolean> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces || typeof coursId !== "string" || (identite !== null && (typeof identite !== "string" || !identite.startsWith("eleve-")))) return false;
  if (!(await suiviDuCours(etablissementDe(acces), acces.id, coursId))?.etat.enCours) return false;
  await admettreLiveKit(coursId, identite);
  return true;
}

/** Phase 4 : enregistre les réponses à une question que le prof vient de fermer (dernière réponse de chaque élève). */
export async function enregistrerReponsesAction(coursEnDirectId: string, coursStudioId: string, blocId: string, reponses: Record<string, unknown>): Promise<number | null> {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces || ![coursEnDirectId, coursStudioId, blocId].every((x) => typeof x === "string" && x.length <= 64) || typeof reponses !== "object" || reponses === null) return null;
  const { enregistrerReponsesDirect } = await import("@/lib/direct-studio");
  return enregistrerReponsesDirect(etablissementDe(acces), acces.id, { coursEnDirectId, coursStudioId, blocId, reponses });
}

/** Phase 4 : bilan des questions d'un cours en direct de l'enseignant. */
export async function resultatsDirectAction(coursEnDirectId: string) {
  const acces = await autoriserEcriture("ENSEIGNANT");
  if (!acces || typeof coursEnDirectId !== "string") return null;
  const { resultatsDuDirect } = await import("@/lib/direct-studio");
  return resultatsDuDirect(etablissementDe(acces), acces.id, coursEnDirectId);
}
