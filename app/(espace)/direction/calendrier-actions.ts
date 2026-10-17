"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture, etablissementDe } from "@/lib/acces";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { ajouterJourSansCours, chargerFeries, confirmerJourSansCours, supprimerJourSansCours } from "@/lib/calendrier";
import { parserDate } from "@/lib/structure-regles";

// Calendrier scolaire, réservé à la direction. Chaque action repasse par la
// garde (rôle, compte non démo) et ne transmet que l'établissement du compte.

function texte(formData: FormData, champ: string): string {
  const valeur = formData.get(champ);
  return typeof valeur === "string" ? valeur.trim().replace(/\s+/g, " ") : "";
}

async function garde() {
  const t = await getTranslations("calendrier");
  const acces = await autoriserEcriture("DIRECTION");
  return { t, etablissementId: acces ? etablissementDe(acces) : null };
}

function fin(t: Awaited<ReturnType<typeof getTranslations>>, resultat: { ok: true } | { ok: false; erreur: string }, succes: string): EtatAction {
  if (!resultat.ok) return { ok: false, message: t(`erreurs.${resultat.erreur}`) };
  // Emplois du temps de tous les rôles.
  revalidatePath("/", "layout");
  return { ok: true, message: succes };
}

export async function chargerFeriesAction(_p: EtatAction, _f: FormData): Promise<EtatAction> {
  const { t, etablissementId } = await garde();
  if (!etablissementId) return { ok: false, message: t("erreurs.acces") };
  const resultat = await chargerFeries(etablissementId, (cle) => t(`feries.${cle}`));
  return fin(t, resultat, t("succes.charges", { n: resultat.ok ? (resultat.ajoutes ?? 0) : 0 }));
}

export async function ajouterJourSansCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, etablissementId } = await garde();
  if (!etablissementId) return { ok: false, message: t("erreurs.acces") };
  const debut = parserDate(formData.get("debut"));
  const finSaisie = formData.get("fin") ? parserDate(formData.get("fin")) : debut;
  if (!debut || !finSaisie) return { ok: false, message: t("erreurs.dateInvalide") };
  const type = formData.get("type") === "FERIE" ? "FERIE" : "VACANCES";
  return fin(t, await ajouterJourSansCours(etablissementId, { type, debut, fin: finSaisie, libelle: texte(formData, "libelle") }), t("succes.ajoute"));
}

export async function supprimerJourSansCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, etablissementId } = await garde();
  if (!etablissementId) return { ok: false, message: t("erreurs.acces") };
  return fin(t, await supprimerJourSansCours(etablissementId, texte(formData, "id")), t("succes.supprime"));
}

export async function confirmerJourSansCoursAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const { t, etablissementId } = await garde();
  if (!etablissementId) return { ok: false, message: t("erreurs.acces") };
  const debut = parserDate(formData.get("debut"));
  if (!debut) return { ok: false, message: t("erreurs.dateInvalide") };
  return fin(t, await confirmerJourSansCours(etablissementId, texte(formData, "id"), debut), t("succes.confirme"));
}
