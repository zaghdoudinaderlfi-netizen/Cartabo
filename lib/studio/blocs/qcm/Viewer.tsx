"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import type { ViewerProps } from "../types";
import { BarreVerification } from "../commun";
import { melanger } from "../hasard";
import { grade } from "./grade";
import { plusieurs, type PropsQcm, type ReponseQcm } from "./schema";

export function Viewer({ props, blocId, graine, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsQcm & { multiple?: boolean }, ReponseQcm>) {
  const t = useTranslations("studio.blocs.qcm");
  const multiple = props.multiple ?? plusieurs(props);
  const choisis = new Set(reponse?.choisis ?? []);
  const ordre = useMemo(() => (props.melanger ? melanger(props.choix, `${graine ?? ""}:${blocId}`) : props.choix), [props.choix, props.melanger, graine, blocId]);
  const actif = !!onReponse && !corrige;
  const juste = corrige ? grade(props, reponse ?? { choisis: [] })?.points === 1 : null;

  const basculer = (id: string) => {
    if (!onReponse) return;
    const suivants = multiple ? (choisis.has(id) ? [...choisis].filter((c) => c !== id) : [...choisis, id]) : [id];
    onReponse({ choisis: suivants });
  };

  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      <legend className="px-1 font-heading text-lg font-bold text-ink-primary" dir="auto">{props.question}</legend>
      <p className="text-xs text-ink-muted">{t(multiple ? "plusieursReponses" : "uneReponse")}</p>
      <ul className="flex flex-col gap-2">
        {ordre.map((c) => {
          const coche = choisis.has(c.id);
          const etat = corrige ? (c.correct ? "bonne" : coche ? "fausse" : "neutre") : "neutre";
          return (
            <li key={c.id}>
              <label className={`flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2 ${etat === "bonne" ? "border-succes-texte bg-succes-fond" : etat === "fausse" ? "border-erreur-texte bg-erreur-fond" : coche ? "border-vert bg-sauge/50" : "border-space-border"} ${actif ? "cursor-pointer hover:border-vert/60" : ""}`}>
                <input type={multiple ? "checkbox" : "radio"} name={`qcm-${blocId}`} checked={coche} disabled={!actif} onChange={() => basculer(c.id)} className="h-5 w-5 accent-[rgb(var(--vert))]" />
                <span className="flex-1 text-ink-primary" dir="auto">{c.texte}</span>
                {etat === "bonne" && <Check className="h-5 w-5 text-succes-texte" aria-label={t("bonneReponse")} />}
                {etat === "fausse" && <X className="h-5 w-5 text-erreur-texte" aria-label={t("mauvaiseReponse")} />}
              </label>
            </li>
          );
        })}
      </ul>
      <BarreVerification corrige={corrige} juste={juste} onVerifier={onVerifier} onRecommencer={onRecommencer} desactive={choisis.size === 0} />
      {corrige && props.explication && (
        <p className="rounded-xl bg-info-fond p-3 text-sm text-info-texte" dir="auto"><strong>{t("explication")} : </strong>{props.explication}</p>
      )}
    </fieldset>
  );
}
