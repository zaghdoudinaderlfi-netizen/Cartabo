"use client";

import { useTranslations } from "next-intl";
import type { ViewerProps } from "../types";
import { BarreVerification } from "../commun";
import type { PropsVraiFaux, ReponseVraiFaux } from "./schema";

export function Viewer({ props, blocId, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsVraiFaux, ReponseVraiFaux>) {
  const t = useTranslations("studio.blocs.vraiFaux");
  const valeur = reponse?.valeur ?? null;
  const justification = reponse?.justification ?? "";
  const actif = !!onReponse && !corrige;
  const repondre = (modif: Partial<ReponseVraiFaux>) => onReponse?.({ valeur, justification, ...modif });

  return (
    <fieldset className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      <legend className="px-1 font-heading text-lg font-bold text-ink-primary" dir="auto">{props.affirmation}</legend>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={t("choix")}>
        {[true, false].map((v) => {
          const choisi = valeur === v;
          const etat = corrige ? (props.vrai === v ? "bonne" : choisi ? "fausse" : "neutre") : "neutre";
          return (
            <label key={String(v)} className={`flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 text-lg font-bold ${etat === "bonne" ? "border-succes-texte bg-succes-fond text-succes-texte" : etat === "fausse" ? "border-erreur-texte bg-erreur-fond text-erreur-texte" : choisi ? "border-vert bg-sauge/60 text-vert" : "border-space-border text-ink-secondary"} ${actif ? "hover:border-vert/60" : "cursor-default"}`}>
              <input type="radio" name={`vf-${blocId}`} checked={choisi} disabled={!actif} onChange={() => repondre({ valeur: v })} className="sr-only" />
              {t(v ? "vrai" : "faux")}
            </label>
          );
        })}
      </div>
      {props.justification && (
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-ink-secondary">{t("justifier")}</span>
          <textarea value={justification} disabled={!actif} maxLength={4000} rows={2} onChange={(e) => repondre({ justification: e.target.value })} className="input" dir="auto" />
        </label>
      )}
      <BarreVerification corrige={corrige} juste={corrige ? valeur === props.vrai : null} onVerifier={onVerifier} onRecommencer={onRecommencer} desactive={valeur === null} />
      {corrige && props.explication && <p className="rounded-xl bg-info-fond p-3 text-sm text-info-texte" dir="auto">{props.explication}</p>}
    </fieldset>
  );
}
