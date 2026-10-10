"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Flag } from "lucide-react";
import { MOTIF_MAX } from "@/lib/messagerie-regles";
import { signalerMessageAction } from "@/app/(espace)/messages/actions";

/** Signaler un message déplacé : il part à la direction et à la vie scolaire, sans que son auteur le sache. */
export function Signaler({ messageId, dejaSignale }: { messageId: string; dejaSignale: boolean }) {
  const t = useTranslations("messagerie.signalement");
  const [retour, formAction, envoi] = useActionState(signalerMessageAction, undefined);
  const [ouvert, setOuvert] = useState(false);

  if (dejaSignale || retour === "ok") {
    return (
      <p className="flex items-center gap-1 text-xs font-bold text-attention-texte" role="status">
        <Flag className="h-3 w-3" aria-hidden />
        {t("fait")}
      </p>
    );
  }
  if (!ouvert) {
    return (
      <button type="button" onClick={() => setOuvert(true)} className="flex items-center gap-1 text-xs text-ink-muted hover:text-erreur-texte">
        <Flag className="h-3 w-3" aria-hidden />
        {t("signaler")}
      </button>
    );
  }
  return (
    <form action={formAction} className="flex w-full max-w-sm flex-col gap-2 rounded-lg border border-space-border bg-space-surface p-3">
      <input type="hidden" name="messageId" value={messageId} />
      <p className="text-xs text-ink-secondary">{t("explication")}</p>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("motif")}</span>
        <input name="motif" maxLength={MOTIF_MAX} className="input" dir="auto" />
      </label>
      {retour && <p role="alert" className="text-sm text-red-500">{retour}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={envoi} className="btn-danger">{envoi ? t("envoi") : t("confirmer")}</button>
        <button type="button" onClick={() => setOuvert(false)} className="btn-ghost">{t("annuler")}</button>
      </div>
    </form>
  );
}
