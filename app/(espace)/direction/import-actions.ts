"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import {
  connusPourEnseignants,
  connusPourParents,
  emailsDejaPris,
  importerEleves,
  importerEnseignants,
  importerParents,
  type Acces,
  type Resultat,
} from "@/lib/comptes";
import { decouperTexte, type ErreurComptes } from "@/lib/comptes-regles";
import { masquerDemarrage } from "@/lib/demarrage";
import { analyserEleves, analyserEnseignants, analyserParents, type Analyse, type ErreurImport } from "@/lib/import-regles";
import { enteteFiches } from "@/lib/envoi-acces";
import { lireTableau } from "@/lib/lecture-fichier";
import { enregistrerLogo } from "@/lib/logo";

// Imports de la mise en route (professeurs, élèves, parents). Chaque action
// repasse par la garde (rôle DIRECTION, compte non démo) ; l'établissement
// vient du compte connecté, et le fichier est contrôlé contre lui seul.
// Tout ou rien : tant qu'une ligne est en erreur, rien n'est créé, et le
// rapport liste toutes les lignes à corriger.

type Refus = { erreur: ErreurImport | ErreurComptes };

/** Le tableau envoyé : un fichier, ou (pour les élèves) une liste collée. */
async function tableauEnvoye(formData: FormData): Promise<string[][] | Refus> {
  const fichier = formData.get("fichier");
  const colle = formData.get("texte");
  if (fichier instanceof File && fichier.size > 0) return (await lireTableau(fichier)) ?? { erreur: "importFichier" };
  if (typeof colle === "string" && colle.trim()) return decouperTexte(colle.trim());
  return { erreur: "importVide" };
}

async function importer<T>(
  formData: FormData,
  analyser: (tableau: string[][], etablissementId: string) => Promise<Analyse<T> | Refus>,
  creer: (etablissementId: string, lignes: T[]) => Promise<Resultat<Acces[]>>
): Promise<EtatAction> {
  const t = await getTranslations("imports");
  const tc = await getTranslations("comptes");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: tc("erreurs.acces") };
  const etablissementId = etablissementDe(acces);

  const message = (erreur: ErreurImport | ErreurComptes) =>
    t.has(`erreurs.${erreur}`) ? t(`erreurs.${erreur as ErreurImport}`) : tc(`erreurs.${erreur as ErreurComptes}`);

  const tableau = await tableauEnvoye(formData);
  if ("erreur" in tableau) return { ok: false, message: message(tableau.erreur) };
  const analyse = await analyser(tableau, etablissementId);
  if ("erreur" in analyse && !("ok" in analyse)) return { ok: false, message: message(analyse.erreur) };
  if (!analyse.ok) {
    if (analyse.erreur) return { ok: false, message: message(analyse.erreur) };
    return {
      ok: false,
      message: t("rapport.refuse", { n: analyse.lignesEnErreur.length }),
      lignesEnErreur: analyse.lignesEnErreur.map((l) => ({ ligne: l.ligne, message: t(`lignes.${l.erreur}`, { valeur: l.valeur ?? "" }) })),
    };
  }

  const resultat = await creer(etablissementId, analyse.lignes);
  if (!resultat.ok) return { ok: false, message: message(resultat.erreur) };
  revalidatePath("/direction", "layout");
  return { ok: true, message: t("importe", { n: resultat.valeur.length }), acces: resultat.valeur, fiche: await enteteFiches(etablissementId) };
}

export async function importerEnseignantsAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return importer(
    formData,
    async (tableau, etablissementId) => {
      const connus = await connusPourEnseignants(etablissementId);
      // Sans année en cours, aucune classe n'existe : les affectations seraient toutes refusées.
      if (!connus.anneeCourante) return { erreur: "anneeManquante" };
      const premiere = analyserEnseignants(tableau, connus);
      if (!premiere.ok) return premiere;
      // Adresses déjà utilisées par un autre compte : signalées ligne par ligne.
      const pris = await emailsDejaPris(premiere.lignes.flatMap((l) => (l.email ? [l.email] : [])));
      return pris.length > 0 ? analyserEnseignants(tableau, { ...connus, emailsPris: pris }) : premiere;
    },
    importerEnseignants
  );
}

export async function importerElevesAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const classeId = formData.get("classeId");
  return importer(
    formData,
    async (tableau) => (typeof classeId === "string" && classeId ? analyserEleves(tableau) : { erreur: "classeObligatoire" }),
    (etablissementId, lignes) => importerEleves(etablissementId, classeId as string, lignes)
  );
}

export async function importerParentsAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return importer(
    formData,
    async (tableau, etablissementId) => {
      const connus = await connusPourParents(etablissementId);
      const premiere = analyserParents(tableau, connus);
      if (!premiere.ok) return premiere;
      const pris = await emailsDejaPris(premiere.lignes.flatMap((l) => (l.email ? [l.email] : [])));
      return pris.length > 0 ? analyserParents(tableau, { ...connus, emailsPris: pris }) : premiere;
    },
    importerParents
  );
}

// ─── Liste de démarrage et logo ───

export async function masquerDemarrageAction(formData: FormData) {
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return;
  await masquerDemarrage(etablissementDe(acces), formData.get("masque") === "oui");
  revalidatePath("/direction", "layout");
}

export async function enregistrerLogoAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("plateforme");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const fichier = formData.get("logo");
  if (!(fichier instanceof File) || fichier.size === 0) return { ok: false, message: t("erreurs.formulaire") };
  const envoi = await enregistrerLogo(etablissementDe(acces), fichier);
  if (!envoi.ok) return { ok: false, message: t(`erreurs.${envoi.erreur}`) };

  revalidatePath("/direction", "layout");
  return { ok: true, message: t("succes.enregistre") };
}
