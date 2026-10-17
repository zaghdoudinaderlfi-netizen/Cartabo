"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { nombreDeTrous, type PropsTrous } from "./schema";

export function Editor({ props, onChange, autoFocus }: EditorProps<PropsTrous>) {
  const t = useTranslations("studio.blocs.trous");
  const n = nombreDeTrous(props.texte);
  return (
    <div className="flex flex-col gap-2">
      <textarea value={props.texte} autoFocus={autoFocus} maxLength={4000} rows={4} onChange={(e) => onChange({ ...props, texte: e.target.value })} placeholder={t("exemple")} aria-label={t("nom")} aria-describedby="aide-trous" className="input font-mono text-sm" dir="auto" />
      <p id="aide-trous" className="text-xs text-ink-muted">{t("aide")}</p>
      <p className={`text-xs font-semibold ${n ? "text-succes-texte" : "text-attention-texte"}`}>{t("compte", { n })}</p>
    </div>
  );
}

/** Réglages : tolérances de la correction. */
export function Reglages({ props, onChange }: EditorProps<PropsTrous>) {
  const t = useTranslations("studio.blocs.trous");
  return (
    <div className="flex flex-col gap-1">
      <span className="field-label">{t("tolerances")}</span>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={props.majuscules} onChange={(e) => onChange({ ...props, majuscules: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
        {t("respecterMajuscules")}
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={props.accents} onChange={(e) => onChange({ ...props, accents: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
        {t("respecterAccents")}
      </label>
      <p className="text-xs text-ink-muted">{t("plusieursAide")}</p>
    </div>
  );
}
