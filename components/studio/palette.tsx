"use client";

import { IconeOutil } from "@/components/ui/icones-outils";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { FAMILLES, type MetaBloc } from "@/lib/studio/blocs/types";

/**
 * Palette des outils, rangés par familles (Contenu, Questions, Documents,
 * Programmation, En classe), avec une recherche. Un clic (ou Entrée) ajoute
 * l'outil après le bloc sélectionné.
 */
export function Palette({ outils, onAjouter }: { outils: MetaBloc[]; onAjouter: (type: string) => void }) {
  const t = useTranslations("studio");
  const [recherche, setRecherche] = useState("");
  const filtre = recherche.trim().toLowerCase();
  const visibles = outils.filter((o) => !filtre || `${t(`blocs.${o.cle}.nom`)} ${t(`blocs.${o.cle}.description`)}`.toLowerCase().includes(filtre));

  return (
    <div className="flex h-full flex-col gap-4">
      <label className="relative block">
        <span className="sr-only">{t("palette.rechercher")}</span>
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder={t("palette.rechercher")} className="input min-h-11 ps-9" />
      </label>
      {visibles.length === 0 && <p className="px-1 text-sm text-ink-muted">{t("palette.vide")}</p>}
      {FAMILLES.map((famille) => {
        const liste = visibles.filter((o) => o.famille === famille);
        if (liste.length === 0) return null;
        return (
          <section key={famille} aria-labelledby={`famille-${famille}`} className="flex flex-col gap-2">
            <h3 id={`famille-${famille}`} className="px-1 text-[11px] font-bold uppercase tracking-widest text-ink-muted">{t(`palette.familles.${famille}`)}</h3>
            <ul className="grid grid-cols-2 gap-1.5">
              {liste.map((o) => {
                const Icone = o.icone;
                return (
                  <li key={o.type}>
                    <button
                      type="button"
                      onClick={() => onAjouter(o.type)}
                      title={t(`blocs.${o.cle}.description`)}
                      className="group flex min-h-[4.5rem] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-space-border bg-space-surface px-1.5 py-2 text-center transition-colors hover:border-vert/60 hover:bg-sauge/50 focus-visible:border-vert"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sauge/70 transition-transform group-hover:scale-110"><IconeOutil type={o.type} icone={Icone} taille={28} /></span>
                      <span className="text-xs font-bold leading-tight text-ink-primary">{t(`blocs.${o.cle}.nom`)}</span>
                      <span className="sr-only">{t(`blocs.${o.cle}.description`)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
