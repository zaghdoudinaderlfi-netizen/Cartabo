"use client";

import { useActionState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { modifierDateNaissanceAction } from "./actions";
import { useToast } from "@/components/ui/toast";

export function DateNaissanceForm({ dateNaissance }: { dateNaissance: string }) {
  const t = useTranslations("profil");
  // L'action renvoie « ok » ou un message d'erreur déjà traduit.
  const [message, formAction, isPending] = useActionState(modifierDateNaissanceAction, undefined);
  const { addToast } = useToast();

  useEffect(() => {
    if (!message) return;
    addToast(message === "ok" ? { type: "success", message: t("succes.naissance") } : { type: "error", message });
  }, [message, addToast, t]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="dateNaissance" className="field-label">{t("naissance.label")}</label>
        <input
          id="dateNaissance"
          name="dateNaissance"
          type="date"
          required
          defaultValue={dateNaissance}
          autoComplete="bday"
          className="input max-w-xs"
        />
      </div>

      <button type="submit" disabled={isPending} className="btn-primary self-start">
        {isPending ? t("envoi") : t("enregistrer")}
      </button>
    </form>
  );
}
