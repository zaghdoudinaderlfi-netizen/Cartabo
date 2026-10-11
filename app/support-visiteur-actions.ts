"use server";

import { getTranslations } from "next-intl/server";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { CHAMP_PIEGE, estPiege } from "@/lib/demandes-regles";
import { adresseIpAppelant, limiterFrequence } from "@/lib/limite-acces";
import { ecrireEnVisiteur } from "@/lib/support";
import { lireMessageVisiteur } from "@/lib/support-regles";

// Bulle de contact de l'accueil : aucune connexion requise, aucune donnée
// d'établissement lue. Seule action publique du support, tenue à part des
// actions gardées (app/support-actions.ts).
const MAX_MESSAGES_PAR_IP = 5;
const FENETRE_MS = 60 * 60 * 1000;

/** Message d'un visiteur de l'accueil, sans connexion. Mêmes protections que la demande de devis : champ piège et limite par adresse IP. */
export async function ecrireEnVisiteurAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("support");
  // Robot : on répond comme si le message était parti, sans rien enregistrer.
  if (estPiege({ [CHAMP_PIEGE]: formData.get(CHAMP_PIEGE) })) return { ok: true, message: t("visiteur.envoye") };

  const message = lireMessageVisiteur({ nom: formData.get("nom"), contact: formData.get("contact"), texte: formData.get("texte") });
  if ("erreur" in message) return { ok: false, message: t(`erreurs.${message.erreur}`) };

  const ip = await adresseIpAppelant();
  if (!(await limiterFrequence(`support:ip:${ip}`, MAX_MESSAGES_PAR_IP, FENETRE_MS))) return { ok: false, message: t("erreurs.tropDeMessages") };

  await ecrireEnVisiteur(message);
  return { ok: true, message: t("visiteur.envoye") };
}
