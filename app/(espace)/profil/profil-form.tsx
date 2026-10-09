"use client";

import { useActionState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { modifierProfilAction } from "./actions";
import { useToast } from "@/components/ui/toast";

export function ProfilForm({ nom, prenom }: { nom: string; prenom: string }) {
  const t = useTranslations("profil");
  // L'action renvoie « ok » ou un message d'erreur déjà traduit.
  const [message, formAction, isPending] = useActionState(modifierProfilAction, undefined);
  const { addToast } = useToast();

  useEffect(() => {
    if (!message) return;
    addToast(message === "ok" ? { type: "success", message: t("succes.profil") } : { type: "error", message });
  }, [message, addToast, t]);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="prenom" className="field-label">{t("identite.prenom")}</label>
        <input id="prenom" name="prenom" type="text" defaultValue={prenom} autoComplete="given-name" className="input" dir="auto" />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="nom" className="field-label">{t("identite.nom")}</label>
        <input id="nom" name="nom" type="text" required defaultValue={nom} autoComplete="family-name" className="input" dir="auto" />
      </div>

      <button type="submit" disabled={isPending} className="btn-primary self-start">
        {isPending ? t("envoi") : t("enregistrer")}
      </button>

      {message && message !== "ok" && (
        <p className="text-sm text-red-400" role="alert">{message}</p>
      )}
    </form>
  );
}
