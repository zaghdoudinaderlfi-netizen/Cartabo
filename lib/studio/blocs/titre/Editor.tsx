"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import type { PropsTitre } from "./schema";

const TAILLES = { 1: "text-3xl", 2: "text-2xl", 3: "text-xl" } as const;

export function Editor({ props, onChange, onSlash, autoFocus }: EditorProps<PropsTitre>) {
  const t = useTranslations("studio.blocs.titre");
  return (
    <input
      value={props.texte}
      autoFocus={autoFocus}
      maxLength={200}
      onChange={(e) => onChange({ ...props, texte: e.target.value })}
      onKeyDown={(e) => {
        if (e.key === "/" && !props.texte && onSlash) {
          e.preventDefault();
          onSlash();
        }
      }}
      placeholder={t("exemple")}
      aria-label={t("nom")}
      className={`w-full bg-transparent font-heading font-extrabold text-ink-primary outline-none placeholder:text-ink-muted/60 ${TAILLES[props.niveau]}`}
      dir="auto"
    />
  );
}

/** Réglages du bloc (panneau de droite) : le niveau du titre. */
export function Reglages({ props, onChange }: EditorProps<PropsTitre>) {
  const t = useTranslations("studio.blocs.titre");
  return (
    <label className="flex flex-col gap-1">
      <span className="field-label">{t("niveau")}</span>
      <select value={props.niveau} onChange={(e) => onChange({ ...props, niveau: Number(e.target.value) as 1 | 2 | 3 })} className="input">
        {[1, 2, 3].map((n) => (
          <option key={n} value={n}>{t(`niveaux.${n}`)}</option>
        ))}
      </select>
    </label>
  );
}
