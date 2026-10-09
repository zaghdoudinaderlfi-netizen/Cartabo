"use client";

import { useActionState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { useToast } from "@/components/ui/toast";

type Action = (prev: string | undefined, formData: FormData) => Promise<string | undefined>;

export function EmailForm({ emailActuel, action }: { emailActuel: string; action: Action }) {
  const t = useTranslations("profil");
  // L'action renvoie « ok » ou un message d'erreur déjà traduit.
  const [message, formAction, isPending] = useActionState(action, undefined);
  const { addToast } = useToast();

  useEffect(() => {
    if (!message) return;
    addToast(message === "ok" ? { type: "success", message: t("email.maj") } : { type: "error", message });
  }, [message, addToast, t]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="field-label">{t("email.label")}</label>
        <input id="email" name="email" type="email" defaultValue={emailActuel} autoComplete="email" className="input" dir="ltr" />
      </div>

      {message && message !== "ok" && (
        <p className="text-sm text-red-400" role="alert">{message}</p>
      )}

      <button type="submit" disabled={isPending} className="btn-primary self-start">
        {isPending ? t("envoi") : t("email.bouton")}
      </button>
    </form>
  );
}
