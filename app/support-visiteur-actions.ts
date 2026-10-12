"use server";

import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import type { EtatAction } from "@/components/structure/formulaire-action";
import { CHAMP_PIEGE, estPiege } from "@/lib/demandes-regles";
import { adresseIpAppelant, limiterFrequence } from "@/lib/limite-acces";
import { ecrireEnVisiteur, lireFilVisiteur, poursuivreEnVisiteur } from "@/lib/support";
import { COOKIE_SUPPORT_VISITEUR, DUREE_COOKIE_SUPPORT_S, estJetonVisiteur, lireMessageVisiteur } from "@/lib/support-regles";

// Bulle de contact de l'accueil : aucune connexion requise, aucune donnée
// d'établissement lue. Seule action publique du support, tenue à part des
// actions gardées (app/support-actions.ts).
const MAX_MESSAGES_PAR_IP = 5;
const FENETRE_MS = 60 * 60 * 1000;

/** Premier message d'un visiteur de l'accueil, sans connexion : il ouvre son fil. Mêmes protections que la demande de devis : champ piège et limite par adresse IP. */
export async function ecrireEnVisiteurAction(_p: EtatAction, formData: FormData): Promise<EtatAction> {
  const t = await getTranslations("support");
  // Robot : on répond comme si le message était parti, sans rien enregistrer.
  if (estPiege({ [CHAMP_PIEGE]: formData.get(CHAMP_PIEGE) })) return { ok: true, message: t("visiteur.envoye") };

  const message = lireMessageVisiteur({ nom: formData.get("nom"), contact: formData.get("contact"), texte: formData.get("texte") });
  if ("erreur" in message) return { ok: false, message: t(`erreurs.${message.erreur}`) };

  const ip = await adresseIpAppelant();
  if (!(await limiterFrequence(`support:ip:${ip}`, MAX_MESSAGES_PAR_IP, FENETRE_MS))) return { ok: false, message: t("erreurs.tropDeMessages") };

  // Le navigateur a déjà un fil : le message s'y ajoute. Sinon le fil est créé, et son jeton posé dans un cookie pour le retrouver dans la bulle.
  const jar = await cookies();
  const jeton = jar.get(COOKIE_SUPPORT_VISITEUR)?.value;
  const fil = estJetonVisiteur(jeton) ? await lireFilVisiteur(jeton, false) : null;
  if (fil) {
    await poursuivreEnVisiteur(fil, message.texte);
  } else {
    jar.set(COOKIE_SUPPORT_VISITEUR, await ecrireEnVisiteur(message), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: DUREE_COOKIE_SUPPORT_S });
  }
  return { ok: true, message: t("visiteur.envoye") };
}
