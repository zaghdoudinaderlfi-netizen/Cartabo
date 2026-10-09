"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { autoriserEcriture } from "@/lib/acces";
import { creerEtablissement, estTypeEtablissement } from "@/lib/etablissements";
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
