import "server-only";
import { EDITEUR } from "./editeur";

// Envoi d'emails par Resend (https://resend.com), appelé par son API HTTP.
//
// Sans RESEND_API_KEY, rien n'est envoyé et l'appelant en est informé : aucune
// fonction ne dépend de l'email pour réussir (une demande est toujours
// enregistrée en base, un mot de passe provisoire toujours affiché).
//
// Tant qu'aucun domaine n'est vérifié chez Resend, l'expéditeur par défaut
// (onboarding@resend.dev) ne livre qu'à l'adresse du titulaire du compte Resend.

export type EnvoiEmail = { ok: true } | { ok: false; raison: "nonConfigure" | "refuse" | "reseau"; detail?: string };

export function emailConfigure(): boolean {
  return !!process.env.RESEND_API_KEY;
}

/** Adresse qui reçoit les demandes de démonstration. */
export function adresseDemandes(): string {
  return process.env.EMAIL_DEMANDES?.trim() || EDITEUR.email;
}

export function echapperHtml(valeur: string): string {
  return valeur.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export async function envoyerEmail(message: {
  a: string;
  sujet: string;
  texte: string;
  html?: string;
  repondreA?: string;
}): Promise<EnvoiEmail> {
  const cle = process.env.RESEND_API_KEY;
  if (!cle) return { ok: false, raison: "nonConfigure" };

  try {
    const reponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_EXPEDITEUR?.trim() || "Cartabo <onboarding@resend.dev>",
        to: [message.a],
        subject: message.sujet,
        text: message.texte,
        ...(message.html ? { html: message.html } : {}),
        ...(message.repondreA ? { reply_to: message.repondreA } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (reponse.ok) return { ok: true };
    return { ok: false, raison: "refuse", detail: `${reponse.status} ${(await reponse.text()).slice(0, 300)}` };
  } catch (e) {
    return { ok: false, raison: "reseau", detail: e instanceof Error ? e.message : undefined };
  }
}
