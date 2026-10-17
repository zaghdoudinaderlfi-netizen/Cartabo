"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import type { PropsVraiFaux } from "./schema";

export function Editor({ props, onChange, autoFocus }: EditorProps<PropsVraiFaux>) {
  const t = useTranslations("studio.blocs.vraiFaux");
  return (
    <div className="flex flex-col gap-3">
      <textarea value={props.affirmation} autoFocus={autoFocus} maxLength={1000} rows={2} onChange={(e) => onChange({ ...props, affirmation: e.target.value })} placeholder={t("exemple")} aria-label={t("affirmation")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <div role="radiogroup" aria-label={t("bonneReponse")} className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-ink-secondary">{t("bonneReponse")}</span>
        {[true, false].map((v) => (
          <button key={String(v)} type="button" role="radio" aria-checked={props.vrai === v} onClick={() => onChange({ ...props, vrai: v })} className={`min-h-11 rounded-xl border-2 px-4 font-bold ${props.vrai === v ? "border-succes-texte bg-succes-fond text-succes-texte" : "border-space-border text-ink-secondary"}`}>
            {t(v ? "vrai" : "faux")}
          </button>
        ))}
      </div>
      <Champ libelle={t("explication")} aide={t("explicationAide")}>
        <textarea value={props.explication} maxLength={1000} rows={2} onChange={(e) => onChange({ ...props, explication: e.target.value })} className="input" dir="auto" />
      </Champ>
    </div>
  );
}

/** Réglages : justification demandée. */
export function Reglages({ props, onChange }: EditorProps<PropsVraiFaux>) {
  const t = useTranslations("studio.blocs.vraiFaux");
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
      <input type="checkbox" checked={props.justification} onChange={(e) => onChange({ ...props, justification: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
      {t("demanderJustification")}
    </label>
  );
}
