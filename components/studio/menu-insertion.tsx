"use client";

import { IconeOutil } from "@/components/ui/icones-outils";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { MetaBloc } from "@/lib/studio/blocs/types";

/**
 * Menu « / » : liste des outils, filtrée en tapant (nom en français ou en
 * arabe selon l'interface), flèches pour choisir, Entrée pour ajouter, Échap
 * pour fermer.
 */
export function MenuInsertion({ outils, onChoisir, onFermer }: { outils: MetaBloc[]; onChoisir: (type: string) => void; onFermer: () => void }) {
  const t = useTranslations("studio");
  const [recherche, setRecherche] = useState("");
  const [rang, setRang] = useState(0);
  const champ = useRef<HTMLInputElement>(null);
  useEffect(() => champ.current?.focus(), []);
  const liste = outils.filter((o) => `${t(`blocs.${o.cle}.nom`)} ${t(`blocs.${o.cle}.description`)}`.toLowerCase().includes(recherche.trim().toLowerCase()));
  const choisi = liste[Math.min(rang, liste.length - 1)];

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-encre/30 p-4 pt-[15vh]" onClick={onFermer}>
      <div role="dialog" aria-modal="true" aria-label={t("insertion.titre")} onClick={(e) => e.stopPropagation()} className="w-full max-w-md overflow-hidden rounded-2xl border border-space-border bg-space-surface shadow-flottante">
        <input
          ref={champ}
          value={recherche}
          onChange={(e) => { setRecherche(e.target.value); setRang(0); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") onFermer();
            if (e.key === "ArrowDown") { e.preventDefault(); setRang((r) => Math.min(r + 1, liste.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setRang((r) => Math.max(r - 1, 0)); }
            if (e.key === "Enter" && choisi) { e.preventDefault(); onChoisir(choisi.type); }
          }}
          placeholder={t("insertion.rechercher")}
          aria-label={t("insertion.rechercher")}
          role="combobox"
          aria-expanded="true"
          aria-controls="liste-insertion"
          aria-activedescendant={choisi ? `insertion-${choisi.type}` : undefined}
          className="w-full border-b border-space-border bg-transparent px-4 py-3 text-base outline-none"
        />
        <ul id="liste-insertion" role="listbox" className="max-h-80 overflow-y-auto p-1.5">
          {liste.length === 0 && <li className="px-3 py-2 text-sm text-ink-muted">{t("insertion.aucun")}</li>}
          {liste.map((o, i) => {
            const Icone = o.icone;
            return (
              <li key={o.type} id={`insertion-${o.type}`} role="option" aria-selected={o === choisi}>
                <button type="button" onClick={() => onChoisir(o.type)} onMouseEnter={() => setRang(i)} className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-start ${o === choisi ? "bg-sauge" : ""}`}>
                  <IconeOutil type={o.type} icone={Icone} taille={26} />
                  <span className="text-sm font-semibold text-ink-primary">{t(`blocs.${o.cle}.nom`)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
