"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Shuffle } from "lucide-react";
import { Icon } from "@/components/ui/Icon";

type Carte = { id: string; enonce: string; reponse: string; explication: string };

/** Cartes de révision d'un quiz : la question d'un côté, la bonne réponse de l'autre. Tout se passe dans le navigateur. */
export function CartesRevision({ cartes }: { cartes: Carte[] }) {
  const t = useTranslations("quiz.cartes");
  const [ordre, setOrdre] = useState(() => cartes.map((_, i) => i));
  const [rang, setRang] = useState(0);
  const [retournee, setRetournee] = useState(false);
  const carte = cartes[ordre[rang]];

  function aller(suivant: number) {
    setRang(suivant);
    setRetournee(false);
  }

  function melanger() {
    const melange = [...ordre];
    for (let i = melange.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [melange[i], melange[j]] = [melange[j], melange[i]];
    }
    setOrdre(melange);
    aller(0);
  }

  if (!carte) return null;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-ink-secondary" role="status">{t("position", { n: rang + 1, total: cartes.length })}</p>

      <section className="card flex min-h-64 flex-col gap-4 p-5 sm:p-8" aria-live="polite">
        <div>
          <p className="eyebrow">{t("question")}</p>
          <p className="mt-1 whitespace-pre-wrap text-lg font-bold text-ink-primary" dir="auto">{carte.enonce}</p>
        </div>
        {retournee ? (
          <div className="border-t border-space-border pt-4">
            <p className="eyebrow">{t("reponse")}</p>
            <p className="mt-1 text-lg font-bold text-succes-texte" dir="auto">{carte.reponse}</p>
            {carte.explication && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-secondary" dir="auto">{carte.explication}</p>}
          </div>
        ) : (
          <div className="mt-auto">
            <button type="button" onClick={() => setRetournee(true)} className="btn-primary">{t("voir")}</button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => aller(rang - 1)} disabled={rang === 0} className="btn-secondary">
          <Icon name="chevron" className="rotate-180 h-4 w-4" aria-hidden />
          {t("precedente")}
        </button>
        <button type="button" onClick={() => aller(rang + 1)} disabled={rang === cartes.length - 1} className="btn-secondary">
          {t("suivante")}
          <Icon name="chevron" className="h-4 w-4" aria-hidden />
        </button>
        {cartes.length > 1 && (
          <button type="button" onClick={melanger} className="btn-secondary">
            <Shuffle className="h-4 w-4" aria-hidden />
            {t("melanger")}
          </button>
        )}
      </div>
    </div>
  );
}
