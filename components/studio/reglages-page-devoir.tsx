"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Library } from "lucide-react";
import { reglerPageDevoirAction } from "@/app/(espace)/enseignant/studio/devoirs-actions";
import { useToast } from "@/components/ui/toast";

/** Page « Rendus » : réglages des pages de la bibliothèque du devoir, modifiables à tout moment. */
export function ReglagesPageDevoir({ devoirId, corrigeVisible, collageAutorise, groupe }: { devoirId: string; corrigeVisible: boolean; collageAutorise: boolean; groupe: boolean }) {
  const t = useTranslations("studio.devoirs.page");
  const router = useRouter();
  const { addToast } = useToast();
  const [valeurs, setValeurs] = useState({ corrigeVisible, collageAutorise, groupe });
  const [enCours, demarrer] = useTransition();

  function regler(cle: "corrigeVisible" | "collageAutorise" | "groupe") {
    const suivant = { ...valeurs, [cle]: !valeurs[cle] };
    setValeurs(suivant);
    demarrer(async () => {
      const r = await reglerPageDevoirAction({ devoirId, [cle]: suivant[cle] });
      if (!r.ok) {
        setValeurs(valeurs);
        addToast({ type: "error", message: t("erreur") });
        return;
      }
      router.refresh();
    });
  }

  const interrupteur = (cle: "corrigeVisible" | "collageAutorise" | "groupe") => (
    <button
      type="button"
      role="switch"
      aria-checked={valeurs[cle]}
      disabled={enCours}
      onClick={() => regler(cle)}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-space-border px-3 text-start hover:border-vert/50 disabled:opacity-60"
    >
      <span>
        <span className="block font-semibold text-ink-primary">{t(cle)}</span>
        <span className="block text-xs text-ink-secondary">{t(`${cle}Aide`)}</span>
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${valeurs[cle] ? "bg-vert" : "bg-space-surface2"}`} aria-hidden>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${valeurs[cle] ? "start-[1.375rem]" : "start-0.5"}`} />
      </span>
    </button>
  );

  return (
    <section className="card flex flex-col gap-3 p-4" aria-labelledby="reglages-page-titre">
      <h2 id="reglages-page-titre" className="flex items-center gap-2 font-bold text-ink-primary">
        <Library className="h-5 w-5 text-vert" aria-hidden />
        {t("titre")}
      </h2>
      {interrupteur("corrigeVisible")}
      {interrupteur("collageAutorise")}
      {interrupteur("groupe")}
    </section>
  );
}
