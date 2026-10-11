"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CHAMP_PIEGE } from "@/lib/demandes-regles";
import { CHAMP_MAX_SUPPORT, TEXTE_MAX_SUPPORT } from "@/lib/support-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { Icon } from "@/components/ui/Icon";
import { ecrireEnVisiteurAction } from "@/app/support-visiteur-actions";

/**
 * Bulle de contact de l'accueil public : écrire au support (problème technique,
 * question) ou demander un devis, sans quitter la page. Le formulaire de devis
 * est celui de la page, rendu par le serveur et passé en enfant.
 */
export function BulleContact({ devis }: { devis: React.ReactNode }) {
  const t = useTranslations("support");
  const [ouvert, setOuvert] = useState(false);
  const [onglet, setOnglet] = useState<"support" | "devis">("support");
  const bouton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!ouvert) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOuvert(false);
        bouton.current?.focus();
      }
    };
    document.addEventListener("keydown", surTouche);
    return () => document.removeEventListener("keydown", surTouche);
  }, [ouvert]);

  return (
    <div className="print:hidden">
      {ouvert && (
        <section role="dialog" aria-label={t("bulle.titre")} className="fixed inset-0 z-50 flex flex-col bg-space-surface sm:inset-auto sm:bottom-24 sm:end-6 sm:max-h-[min(42rem,calc(100vh-8rem))] sm:w-[26rem] sm:rounded-2xl sm:border sm:border-space-border sm:shadow-flottante">
          <header className="flex items-center gap-3 bg-vert px-4 py-3 text-accent-fg sm:rounded-t-2xl">
            <div className="min-w-0 flex-1">
              <h2 className="font-heading text-lg font-bold">{t("bulle.titre")}</h2>
              <p className="text-sm opacity-85">{t("bulle.sousTitre")}</p>
            </div>
            <button type="button" onClick={() => setOuvert(false)} aria-label={t("bulle.fermer")} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/15">
              <Icon name="fermer" size={20} />
            </button>
          </header>
          <div role="tablist" aria-label={t("bulle.titre")} className="flex border-b border-space-border px-2">
            {(["support", "devis"] as const).map((o) => (
              <button key={o} type="button" role="tab" aria-selected={onglet === o} onClick={() => setOnglet(o)} className={`min-h-11 flex-1 border-b-2 px-3 text-sm font-bold ${onglet === o ? "border-vert text-vert" : "border-transparent text-ink-secondary hover:text-ink-primary"}`}>
                {t(`bulle.${o}`)}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4" role="tabpanel">
            {onglet === "devis" ? (
              devis
            ) : (
              <FormulaireAction action={ecrireEnVisiteurAction} className="relative flex flex-col gap-3">
                <p className="text-sm text-ink-secondary">{t("visiteur.intro")}</p>
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("visiteur.nom")}</span>
                  <input name="nom" required maxLength={CHAMP_MAX_SUPPORT} className="input" dir="auto" autoComplete="name" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("visiteur.contact")}</span>
                  <input name="contact" required maxLength={CHAMP_MAX_SUPPORT} className="input" dir="ltr" autoComplete="email" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("visiteur.message")}</span>
                  <textarea name="texte" required rows={5} maxLength={TEXTE_MAX_SUPPORT} className="input" dir="auto" />
                </label>
                {/* Champ piège : hors de l'écran et hors de la tabulation, ignoré des lecteurs d'écran. */}
                <div aria-hidden className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
                  <input name={CHAMP_PIEGE} type="text" tabIndex={-1} autoComplete="off" />
                </div>
                <button type="submit" className="btn-primary w-fit">{t("envoyer")}</button>
                <p className="text-xs text-ink-muted">{t("visiteur.dejaCompte")}</p>
              </FormulaireAction>
            )}
          </div>
        </section>
      )}
      <button
        ref={bouton}
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        aria-label={t("bulle.titre")}
        className={`bulle-contact fixed bottom-6 end-6 z-50 h-14 w-14 items-center justify-center rounded-full bg-vert text-accent-fg shadow-flottante hover:bg-vert-fonce ${ouvert ? "hidden sm:flex" : "flex"}`}
      >
        <Icon name={ouvert ? "fermer" : "messages"} size={26} />
      </button>
    </div>
  );
}
