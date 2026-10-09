"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import { creerEtablissement, estDirectionDe, estTypeEtablissement, lireEtablissementAdmin } from "@/lib/etablissements";
import { changerStatut, creerCompte, reinitialiserMotDePasse } from "@/lib/comptes";
import { nettoyerEmail } from "@/lib/comptes-regles";
import { nettoyerNom } from "@/lib/structure-regles";
import type { EtatAction } from "@/components/structure/formulaire-action";

export async function creerEtablissementAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("admin");
  const te = await getTranslations("structure.erreurs");
  const acces = await autoriserEcriture("SUPER_ADMIN");
  if (!acces) return { ok: false, message: te("acces") };

  const type = formData.get("type");
  const email = formData.get("email");
  if (!estTypeEtablissement(type) || typeof email !== "string") return { ok: false, message: te("formulaire") };

  const nom = nettoyerNom(formData.get("nom"));
  if ("erreur" in nom) return { ok: false, message: te(nom.erreur) };
  const ville = nettoyerNom(formData.get("ville"));
  if ("erreur" in ville) return { ok: false, message: te(ville.erreur) };
  const nomDirection = nettoyerNom(formData.get("nomDirection"));
  if ("erreur" in nomDirection) return { ok: false, message: te(nomDirection.erreur) };
  // Champs facultatifs : vides, ils ne sont pas enregistrés.
  const nomAr = nettoyerNom(formData.get("nomAr"));
  const prenom = nettoyerNom(formData.get("prenomDirection"));

  const emailNettoye = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNettoye)) return { ok: false, message: t("erreurs.email") };

  const resultat = await creerEtablissement({
    nom: nom.nom,
    nomAr: "nom" in nomAr ? nomAr.nom : null,
    type,
    ville: ville.nom,
    direction: { nom: nomDirection.nom, prenom: "nom" in prenom ? prenom.nom : null, email: emailNettoye },
  });
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };

  revalidatePath("/admin", "layout");
  return { ok: true, message: t("cree", { email: emailNettoye }), secret: resultat.motDePasse };
}

// ─── Comptes de direction ───
// Le super-admin n'agit que sur des comptes de DIRECTION : chaque action
// revérifie que le compte visé en est un, dans l'établissement indiqué.

function champ(formData: FormData, nom: string): string | null {
  const valeur = formData.get(nom);
  return typeof valeur === "string" && valeur.trim() ? valeur.trim() : null;
}

export async function ajouterDirectionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("admin");
  const tc = await getTranslations("comptes");
  const acces = await autoriserEcriture("SUPER_ADMIN");
  if (!acces) return { ok: false, message: tc("erreurs.acces") };

  const etablissementId = champ(formData, "etablissementId");
  const nom = nettoyerNom(formData.get("nom"));
  const prenom = nettoyerNom(formData.get("prenom"));
  const email = nettoyerEmail(formData.get("email"));
  if (!etablissementId || !(await lireEtablissementAdmin(etablissementId))) {
    return { ok: false, message: tc("erreurs.introuvable") };
  }
  if ("erreur" in nom) return { ok: false, message: tc(`erreurs.${nom.erreur as "nomObligatoire"}`) };
  if (!email) return { ok: false, message: t("erreurs.email") };

  const resultat = await creerCompte(etablissementId, {
    role: "DIRECTION",
    nom: nom.nom,
    prenom: "nom" in prenom ? prenom.nom : null,
    nomAr: null,
    prenomAr: null,
    email,
    classeId: null,
  });
  if (!resultat.ok) return { ok: false, message: tc(`erreurs.${resultat.erreur}`) };

  revalidatePath("/admin", "layout");
  return { ok: true, message: tc("succes.cree"), acces: [resultat.valeur] };
}

export async function reinitialiserDirectionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const tc = await getTranslations("comptes");
  const acces = await autoriserEcriture("SUPER_ADMIN");
  if (!acces) return { ok: false, message: tc("erreurs.acces") };

  const etablissementId = champ(formData, "etablissementId");
  const id = champ(formData, "id");
  if (!etablissementId || !id || !(await estDirectionDe(etablissementId, id))) {
    return { ok: false, message: tc("erreurs.introuvable") };
  }
  const resultat = await reinitialiserMotDePasse(etablissementId, acces.id, id);
  if (!resultat.ok) return { ok: false, message: tc(`erreurs.${resultat.erreur}`) };

  revalidatePath("/admin", "layout");
  return { ok: true, message: tc("succes.reinitialise"), acces: [resultat.valeur] };
}

export async function statutDirectionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const tc = await getTranslations("comptes");
  const acces = await autoriserEcriture("SUPER_ADMIN");
  if (!acces) return { ok: false, message: tc("erreurs.acces") };

  const etablissementId = champ(formData, "etablissementId");
  const id = champ(formData, "id");
  const statut = formData.get("statut");
  if (!etablissementId || !id || (statut !== "ACTIF" && statut !== "SUSPENDU") || !(await estDirectionDe(etablissementId, id))) {
    return { ok: false, message: tc("erreurs.introuvable") };
  }
  const resultat = await changerStatut(etablissementId, acces.id, id, statut);
  if (!resultat.ok) return { ok: false, message: tc(`erreurs.${resultat.erreur}`) };

  revalidatePath("/admin", "layout");
  return { ok: true, message: tc("succes.enregistre") };
}
