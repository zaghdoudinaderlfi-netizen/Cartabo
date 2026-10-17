"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import type { PropsMinuteur } from "./schema";

export function Editor({ props, onChange }: EditorProps<PropsMinuteur>) {
  const t = useTranslations("studio.blocs.minuteur");
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Champ libelle={t("titre")}>
        <input value={props.titre} maxLength={160} onChange={(e) => onChange({ ...props, titre: e.target.value })} placeholder={t("titreExemple")} className="input" dir="auto" />
      </Champ>
      <Champ libelle={t("minutes")} aide={t("aide")}>
        <input type="number" min={1} max={180} value={props.minutes} onChange={(e) => onChange({ ...props, minutes: Math.max(1, Math.min(180, Math.round(Number(e.target.value) || 1))) })} className="input w-28" />
      </Champ>
    </div>
  );
}
