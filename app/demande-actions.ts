"use server";

import { getLocale, getTranslations } from "next-intl/server";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { enregistrerDemande } from "@/lib/demandes";
import { estPiege, validerDemande } from "@/lib/demandes-regles";
import { adresseIpAppelant, limiterFrequence } from "@/lib/limite-acces";

// Formulaire public de la page d'accueil : aucune connexion requise. Deux
// protections contre les envois automatiques : un champ piège, et une limite
// de fréquence par adresse IP.
const MAX_DEMANDES_PAR_IP = 5;
const FENETRE_MS = 60 * 60 * 1000;

export async function envoyerDemandeAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("demande");
  const champs = Object.fromEntries(formData.entries());

  // Robot : on répond comme si la demande était partie, sans rien enregistrer.
  if (estPiege(champs)) return { ok: true, message: t("envoyee") };

  const validation = validerDemande(champs);
  if (!validation.ok) return { ok: false, message: t(`erreurs.${validation.erreur}`) };

  const ip = await adresseIpAppelant();
  if (!(await limiterFrequence(`demande:ip:${ip}`, MAX_DEMANDES_PAR_IP, FENETRE_MS))) {
    return { ok: false, message: t("erreurs.tropDeDemandes") };
  }

  await enregistrerDemande(validation.demande, (await getLocale()) === "ar" ? "AR" : "FR");
  return { ok: true, message: t("envoyee") };
}
