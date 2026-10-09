import "server-only";
import { headers } from "next/headers";
import { emailConfigure, envoyerEmail } from "./email";
import { emailAcces } from "./fiches-regles";
import { prisma } from "./prisma";

// Remise des identifiants par email, en option, aux comptes qui ont une
// adresse. La fiche imprimable reste toujours proposée : un email peut ne pas
// arriver.

/** Adresse de la page de connexion : NEXT_PUBLIC_SITE_URL, sinon l'hôte de la requête. */
export async function adresseConnexion(): Promise<string> {
  const fixe = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (fixe) return `${fixe}/connexion`;
  const h = await headers();
  const hote = h.get("x-forwarded-host") ?? h.get("host") ?? "cartabo.vercel.app";
  const protocole = h.get("x-forwarded-proto") ?? (hote.startsWith("localhost") ? "http" : "https");
  return `${protocole}://${hote}/connexion`;
}

/** Nom, nom arabe et logo de l'établissement, imprimés en tête des fiches. */
export async function enteteFiches(etablissementId: string) {
  const e = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { nom: true, nomAr: true, logoUrl: true } });
  return e ? { etablissement: e.nom, etablissementAr: e.nomAr, logoUrl: e.logoUrl } : undefined;
}

export type BilanEnvoi = { configure: boolean; envoyes: number; echecs: number; sansAdresse: number };

export async function envoyerAccesParEmail(
  liste: { nomComplet: string; connexion: string; motDePasse: string; email?: string | null }[],
  etablissement: string | null
): Promise<BilanEnvoi> {
  const avecAdresse = liste.filter((a) => a.email);
  const bilan: BilanEnvoi = { configure: emailConfigure(), envoyes: 0, echecs: 0, sansAdresse: liste.length - avecAdresse.length };
  if (!bilan.configure) return bilan;

  const adresse = await adresseConnexion();
  // L'un après l'autre : Resend limite le nombre d'envois par seconde.
  for (const acces of avecAdresse) {
    const { sujet, texte } = emailAcces(acces, etablissement, adresse);
    const envoi = await envoyerEmail({ a: acces.email!, sujet, texte });
    if (envoi.ok) bilan.envoyes++;
    else {
      bilan.echecs++;
      // Jamais le mot de passe dans les journaux : seulement la raison.
      console.error(`[acces] email non envoyé : ${envoi.raison} ${envoi.detail ?? ""}`);
    }
  }
  return bilan;
}
