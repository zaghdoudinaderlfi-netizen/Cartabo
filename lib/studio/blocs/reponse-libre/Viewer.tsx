"use client";

import { useTranslations } from "next-intl";
import type { ViewerProps } from "../types";
import type { PropsReponseLibre, ReponseLibre } from "./schema";

export function Viewer({ props, blocId, reponse, onReponse, corrige }: ViewerProps<PropsReponseLibre, ReponseLibre>) {
  const t = useTranslations("studio.blocs.reponseLibre");
  const actif = !!onReponse && !corrige;
  const id = `${blocId}-reponse`;
  const commun = {
    id,
    value: reponse?.texte ?? "",
    disabled: !actif,
    maxLength: 20000,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onReponse?.({ texte: e.target.value }),
    placeholder: t("placeholder"),
    className: "input",
    dir: "auto" as const,
  };
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-space-border p-4">
      <label htmlFor={id} className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</label>
      {props.format === "courte" ? <input {...commun} /> : <textarea {...commun} rows={6} />}
      <p className="text-xs text-ink-muted">{t("corrigeeParEnseignant", { points: props.bareme })}</p>
    </div>
  );
}
