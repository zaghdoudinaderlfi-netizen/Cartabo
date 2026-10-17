"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { fermerDevoirAction, retirerDevoirAction } from "@/app/(espace)/enseignant/studio/devoirs-actions";
import { useToast } from "@/components/ui/toast";

/** Fermer un devoir ouvert maintenant, ou retirer un devoir qu'aucun élève n'a commencé (avec confirmation). */
export function BoutonsDevoir({ devoirId, peutFermer, peutRetirer }: { devoirId: string; peutFermer: boolean; peutRetirer: boolean }) {
  const t = useTranslations("studio.devoirs");
  const { addToast } = useToast();
  const router = useRouter();
  const [occupe, setOccupe] = useState(false);
  const agir = async (action: typeof fermerDevoirAction, question: string, succes: string) => {
    if (!window.confirm(question)) return;
    setOccupe(true);
    try {
      const r = await action(devoirId);
      addToast({ type: r.ok ? "success" : "error", message: r.ok ? succes : t(`erreurs.${r.erreur}`) });
      if (r.ok) router.refresh();
    } finally {
      setOccupe(false);
    }
  };
  return (
    <>
      {peutFermer && <button type="button" disabled={occupe} onClick={() => agir(fermerDevoirAction, t("confirmerFermer"), t("ferme"))} className="btn-ghost min-h-11">{t("fermer")}</button>}
      {peutRetirer && <button type="button" disabled={occupe} onClick={() => agir(retirerDevoirAction, t("confirmerRetirer"), t("retire"))} className="btn-ghost min-h-11 text-erreur-texte">{t("retirer")}</button>}
    </>
  );
}
