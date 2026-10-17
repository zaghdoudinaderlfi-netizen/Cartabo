"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { MetaBloc } from "@/lib/studio/blocs/types";

/**
 * Palette des outils : deux onglets, « Essentiels » et « Ma matière ». Un clic
 * (ou Entrée) ajoute l'outil après le bloc sélectionné.
 */
export function Palette({ outils, onAjouter }: { outils: MetaBloc[]; onAjouter: (type: string) => void }) {
  const t = useTranslations("studio");
  const [onglet, setOnglet] = useState<"essentiels" | "matiere">("essentiels");
  const liste = outils.filter((o) => o.categorie === onglet);
  return (
    <div className="flex h-full flex-col gap-3">
      <div role="tablist" aria-label={t("palette.titre")} className="grid grid-cols-2 gap-1 rounded-xl bg-space-surface2 p-1">
        {(["essentiels", "matiere"] as const).map((o) => (
          <button key={o} role="tab" type="button" aria-selected={onglet === o} onClick={() => setOnglet(o)} className={`min-h-11 rounded-lg px-2 text-sm font-bold ${onglet === o ? "bg-space-surface text-vert shadow-sm" : "text-ink-secondary"}`}>
            {t(`palette.${o}`)}
          </button>
        ))}
      </div>
      {liste.length === 0 ? (
        <p className="px-1 text-sm text-ink-muted">{t("palette.vide")}</p>
      ) : (
        <ul className="flex flex-col gap-1.5" role="tabpanel">
          {liste.map((o) => {
            const Icone = o.icone;
            return (
              <li key={o.type}>
                <button type="button" onClick={() => onAjouter(o.type)} className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-space-border bg-space-surface px-3 py-2 text-start hover:border-vert/50 hover:bg-sauge/40">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sauge text-vert"><Icone className="h-5 w-5" aria-hidden /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink-primary">{t(`blocs.${o.cle}.nom`)}</span>
                    <span className="block text-xs text-ink-secondary">{t(`blocs.${o.cle}.description`)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
