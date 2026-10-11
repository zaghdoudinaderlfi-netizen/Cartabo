"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import { notifierBulletins } from "@/lib/notifications-evenements";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { creerMention, creerType, definirCloture, definirRang, modifierType, supprimerMention, supprimerType, type Resultat } from "@/lib/bulletins";
import { nettoyerNom, parserPoids, parserSeuil, type ErreurBulletins } from "@/lib/bulletins-regles";

// Réglages du bulletin et clôture des trimestres, réservés à la direction.
// Chaque action repasse par la garde et ne transmet à lib/bulletins.ts que
// l'établissement du compte.

type Succes = "enregistre" | "cree" | "supprime" | "cloture" | "rouvert";

async function executer(succes: Succes, travail: (etablissementId: string) => Promise<Resultat | ErreurBulletins>): Promise<EtatAction> {
  const t = await getTranslations("bulletins");
  const acces = await autoriserEcriture("DIRECTION");
  if (!acces) return { ok: false, message: t("erreurs.acces") };

  const resultat = await travail(etablissementDe(acces));
  const erreur = typeof resultat === "string" ? resultat : resultat.ok ? null : resultat.erreur;
  if (erreur) return { ok: false, message: t(`erreurs.${erreur}`) };

  // Les réglages changent aussi les écrans des enseignants, des élèves et des parents.
  revalidatePath("/", "layout");
  return { ok: true, message: t(`succes.${succes}`) };
}

function texte(formData: FormData, champ: string): string | null {
  const valeur = formData.get(champ);
  return typeof valeur === "string" && valeur.trim() ? valeur.trim() : null;
}

/** Nom, nom arabe facultatif et poids d'un type de devoir. */
function lireType(formData: FormData) {
  const nom = nettoyerNom(formData.get("nom"));
  if ("erreur" in nom) return nom;
  const nomAr = texte(formData, "nomAr") ? nettoyerNom(formData.get("nomAr")) : null;
  if (nomAr && "erreur" in nomAr) return nomAr;
  const poids = parserPoids(formData.get("poids"));
  if (poids === null) return { erreur: "poidsInvalide" as const };
  return { nom: nom.nom, nomAr: nomAr?.nom ?? null, poids };
}

export async function creerTypeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const type = lireType(formData);
    return "erreur" in type ? type.erreur : creerType(etablissementId, type);
  });
}

export async function modifierTypeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", async (etablissementId) => {
    const id = texte(formData, "id");
    if (!id) return "formulaire";
    const type = lireType(formData);
    return "erreur" in type ? type.erreur : modifierType(etablissementId, id, type);
  });
}

export async function supprimerTypeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("supprime", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? supprimerType(etablissementId, id) : "formulaire";
  });
}

export async function creerMentionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("cree", async (etablissementId) => {
    const nom = nettoyerNom(formData.get("nom"));
    if ("erreur" in nom) return nom.erreur;
    const nomAr = texte(formData, "nomAr") ? nettoyerNom(formData.get("nomAr")) : null;
    if (nomAr && "erreur" in nomAr) return nomAr.erreur;
    const seuil = parserSeuil(formData.get("seuil"));
    if (seuil === null) return "seuilInvalide";
    return creerMention(etablissementId, { seuil, nom: nom.nom, nomAr: nomAr?.nom ?? null });
  });
}

export async function supprimerMentionAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("supprime", async (etablissementId) => {
    const id = texte(formData, "id");
    return id ? supprimerMention(etablissementId, id) : "formulaire";
  });
}

export async function definirRangAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  return executer("enregistre", (etablissementId) => definirRang(etablissementId, formData.get("avecRang") === "on"));
}

/** Champ « cloturee » à 1 : clôturer ; sinon rouvrir. */
export async function definirClotureAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const cloturee = formData.get("cloturee") === "1";
  return executer(cloturee ? "cloture" : "rouvert", async (etablissementId) => {
    const id = texte(formData, "id");
    if (!id) return "formulaire";
    const resultat = await definirCloture(etablissementId, id, cloturee);
    // Clôturer publie les bulletins du trimestre : élèves et parents sont prévenus.
    if (resultat.ok && cloturee) await notifierBulletins(etablissementId, id);
    return resultat;
  });
}
