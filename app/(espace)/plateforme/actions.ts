"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { estStatutDemande } from "@/lib/demandes-regles";
import { enregistrerLogo } from "@/lib/logo";
import {
  ajouterDirection,
  changerStatutDirection,
  creerEtablissementPlateforme,
  mettreAJourDemande,
  modifierEtablissementPlateforme,
  reactiverEtablissement,
  reglerAbonnement,
  reglerAdresseEtablissement,
  reinitialiserDirection,
  suspendreEtablissement,
  type Resultat,
} from "@/lib/plateforme";
import { lireAbonnement, lireIdentite, lireNotes, lireNouvelEtablissement, type ErreurPlateforme } from "@/lib/plateforme-regles";
import { nettoyerEmail, type ErreurComptes } from "@/lib/comptes-regles";
import { nettoyerNom } from "@/lib/structure-regles";
import { lireAdresse } from "@/lib/adresse-regles";

// Actions de la console de la plateforme. Chacune repasse par la garde (rôle
// SUPER_ADMIN relu en base, compte non démo), puis par la seconde vérification
// de lib/plateforme.ts ; rien ne repose sur ce que l'interface affiche.

type Refus = { ok: false; erreur: ErreurPlateforme | ErreurComptes };
type Succes = "enregistre" | "cree" | "suspendu" | "reactive" | "reinitialise";

async function executer(
  succes: Succes,
  travail: (acteurId: string) => Promise<Resultat<unknown> | Refus>,
  apres?: (valeur: unknown) => EtatAction | void
): Promise<EtatAction> {
  const t = await getTranslations("plateforme");
  const tc = await getTranslations("comptes");
  const acces = await autoriserEcriture("SUPER_ADMIN");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const resultat = await travail(acces.id);
  if (!resultat.ok) {
    const message = t.has(`erreurs.${resultat.erreur}`) ? t(`erreurs.${resultat.erreur as ErreurPlateforme}`) : tc(`erreurs.${resultat.erreur as ErreurComptes}`);
    return { ok: false, message };
  }

  revalidatePath("/plateforme", "layout");
  return apres?.(resultat.valeur) ?? { ok: true, message: t(`succes.${succes}`) };
}

function texte(formData: FormData, champ: string): string | null {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur.trim() ? valeur.trim() : null;
}

/** Logo joint au formulaire, s'il y en a un. */
function fichierLogo(formData: FormData): File | null {
  const fichier = formData.get("logo");
  return fichier instanceof File && fichier.size > 0 ? fichier : null;
}

// ─── Demandes ───

export async function mettreAJourDemandeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (acteurId) => {
    const id = texte(formData, "id");
    const statut = formData.get("statut");
    const notes = lireNotes(formData.get("notes"));
    if (!id || !estStatutDemande(statut)) return { ok: false, erreur: "formulaire" };
    if (!notes.ok) return notes;
    return mettreAJourDemande(acteurId, id, { statut, notes: notes.notes });
  });
}

// ─── Établissements ───

export async function creerEtablissementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("plateforme");
  let logoRefuse: string | null = null;

  return executer(
    "cree",
    async (acteurId) => {
      const lecture = lireNouvelEtablissement(Object.fromEntries(formData.entries()));
      if (!lecture.ok) return lecture;
      const creation = await creerEtablissementPlateforme(acteurId, lecture.etablissement);
      if (!creation.ok) return creation;

      // Le logo vient après : s'il est refusé, l'établissement existe quand même.
      const logo = fichierLogo(formData);
      if (logo) {
        const envoi = await enregistrerLogo(creation.valeur.id, logo);
        if (!envoi.ok) logoRefuse = t(`erreurs.${envoi.erreur}`);
      }
      // Demande d'origine, si l'assistant a été ouvert depuis une demande : elle passe à « signée ».
      const demandeId = texte(formData, "demandeId");
      if (demandeId) await mettreAJourDemande(acteurId, demandeId, { statut: "SIGNEE", notes: texte(formData, "demandeNotes") });
      return creation;
    },
    (valeur) => {
      const { acces } = valeur as { acces: { nomComplet: string; connexion: string; motDePasse: string } };
      return {
        ok: true,
        message: logoRefuse ? `${t("succes.cree")} ${t("logoNonEnregistre", { raison: logoRefuse })}` : t("succes.cree"),
        acces: [acces],
      };
    }
  );
}

export async function modifierEtablissementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (acteurId) => {
    const id = texte(formData, "id");
    const identite = lireIdentite(Object.fromEntries(formData.entries()));
    if (!id) return { ok: false, erreur: "formulaire" };
    if (!identite.ok) return identite;
    const { ok: _ok, ...donnees } = identite;
    void _ok;
    const resultat = await modifierEtablissementPlateforme(acteurId, id, donnees);
    if (!resultat.ok) return resultat;

    const logo = fichierLogo(formData);
    if (logo) {
      const envoi = await enregistrerLogo(id, logo);
      if (!envoi.ok) return envoi;
    }
    return resultat;
  });
}

export async function reglerAdresseAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (acteurId) => {
    const id = texte(formData, "id");
    if (!id) return { ok: false, erreur: "formulaire" };
    const lecture = lireAdresse(formData.get("adresse"));
    if (!lecture.ok) return lecture;
    return reglerAdresseEtablissement(acteurId, id, lecture.adresse);
  });
}

export async function reglerAbonnementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (acteurId) => {
    const id = texte(formData, "id");
    const reglage = lireAbonnement(Object.fromEntries(formData.entries()));
    if (!id) return { ok: false, erreur: "formulaire" };
    if (!reglage.ok) return reglage;
    const { ok: _ok, ...donnees } = reglage;
    void _ok;
    return reglerAbonnement(acteurId, id, donnees);
  });
}

export async function suspendreEtablissementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("suspendu", async (acteurId) => {
    const id = texte(formData, "id");
    return id ? suspendreEtablissement(acteurId, id) : { ok: false, erreur: "formulaire" };
  });
}

export async function reactiverEtablissementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("reactive", async (acteurId) => {
    const id = texte(formData, "id");
    return id ? reactiverEtablissement(acteurId, id) : { ok: false, erreur: "formulaire" };
  });
}

// ─── Comptes de direction ───

const remettre = (succes: string) => (valeur: unknown) =>
  ({ ok: true, message: succes, acces: [valeur as { nomComplet: string; connexion: string; motDePasse: string }] }) satisfies EtatAction;

export async function ajouterDirectionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const tc = await getTranslations("comptes");
  return executer(
    "cree",
    async (acteurId) => {
      const etablissementId = texte(formData, "etablissementId");
      const nom = nettoyerNom(formData.get("nom"));
      const prenom = nettoyerNom(formData.get("prenom"));
      const email = nettoyerEmail(formData.get("email"));
      if (!etablissementId) return { ok: false, erreur: "formulaire" };
      if ("erreur" in nom) return { ok: false, erreur: "nomObligatoire" };
      if (!email) return { ok: false, erreur: "emailInvalide" };
      return ajouterDirection(acteurId, etablissementId, { nom: nom.nom, prenom: "nom" in prenom ? prenom.nom : null, email });
    },
    remettre(tc("succes.cree"))
  );
}

export async function reinitialiserDirectionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const tc = await getTranslations("comptes");
  return executer(
    "reinitialise",
    async (acteurId) => {
      const etablissementId = texte(formData, "etablissementId");
      const id = texte(formData, "id");
      if (!etablissementId || !id) return { ok: false, erreur: "formulaire" };
      return reinitialiserDirection(acteurId, etablissementId, id);
    },
    remettre(tc("succes.reinitialise"))
  );
}

export async function statutDirectionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (acteurId) => {
    const etablissementId = texte(formData, "etablissementId");
    const id = texte(formData, "id");
    const statut = formData.get("statut");
    if (!etablissementId || !id || (statut !== "ACTIF" && statut !== "SUSPENDU")) return { ok: false, erreur: "formulaire" };
    return changerStatutDirection(acteurId, etablissementId, id, statut);
  });
}

/** Ouvre l'assistant de création prérempli avec une demande. */
export async function creerDepuisDemandeAction(formData: FormData) {
  const acces = await autoriserEcriture("SUPER_ADMIN");
  const id = texte(formData, "id");
  if (!acces || !id) redirect("/plateforme/demandes");
  redirect(`/plateforme/etablissements/nouveau?demande=${encodeURIComponent(id)}`);
}
