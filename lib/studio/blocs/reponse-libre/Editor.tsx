"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import type { PropsReponseLibre } from "./schema";

export function Editor({ props, onChange, autoFocus }: EditorProps<PropsReponseLibre>) {
  const t = useTranslations("studio.blocs.reponseLibre");
  return (
    <div className="flex flex-col gap-2">
      <textarea value={props.consigne} autoFocus={autoFocus} maxLength={2000} rows={2} onChange={(e) => onChange({ ...props, consigne: e.target.value })} placeholder={t("exemple")} aria-label={t("consigne")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <div className={`rounded-xl border border-dashed border-space-border bg-space-surface2/60 px-3 text-sm text-ink-muted ${props.format === "courte" ? "py-2" : "py-8"}`}>{t(props.format === "courte" ? "zoneCourte" : "zoneLongue")}</div>
    </div>
  );
}

/** Réglages : réponse courte ou longue, barème. */
export function Reglages({ props, onChange }: EditorProps<PropsReponseLibre>) {
  const t = useTranslations("studio.blocs.reponseLibre");
  return (
    <div className="flex flex-col gap-3">
      <Champ libelle={t("format")}>
        <select value={props.format} onChange={(e) => onChange({ ...props, format: e.target.value === "courte" ? "courte" : "longue" })} className="input">
          <option value="courte">{t("formats.courte")}</option>
          <option value="longue">{t("formats.longue")}</option>
        </select>
      </Champ>
      <Champ libelle={t("bareme")}>
        <input type="number" min={0} max={100} value={props.bareme} onChange={(e) => onChange({ ...props, bareme: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) })} className="input" />
      </Champ>
    </div>
  );
}
