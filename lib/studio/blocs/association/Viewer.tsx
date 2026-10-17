"use client";

import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import type { ViewerProps } from "../types";
import { BarreVerification } from "../commun";
import { grade } from "./grade";
import type { PropsAssociation, ReponseAssociation } from "./schema";

/**
 * Association : la colonne de droite est numérotée par des lettres ; pour
 * chaque élément de gauche, l'élève choisit sa lettre dans une liste (au doigt
 * comme au clavier).
 */
export function Viewer({ props, blocId, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsAssociation, ReponseAssociation>) {
  const t = useTranslations("studio.blocs.association");
  const liens = reponse?.liens ?? {};
  const actif = !!onReponse && !corrige;
  const lettre = (i: number) => String.fromCharCode(65 + i);
  const note = corrige ? grade(props, reponse ?? { liens: {} }) : null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      {props.consigne && <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <ul className="flex flex-col gap-2">
          {props.gauches.map((g) => {
            const choisi = liens[g.id] ?? "";
            const juste = corrige ? choisi === g.cible : null;
            const bonne = props.droites.findIndex((d) => d.id === g.cible);
            return (
              <li key={g.id} className={`flex min-h-12 flex-wrap items-center gap-2 rounded-xl border-2 px-3 py-1.5 ${juste === true ? "border-succes-texte bg-succes-fond" : juste === false ? "border-erreur-texte bg-erreur-fond" : "border-space-border"}`}>
                <label htmlFor={`${blocId}-${g.id}`} className="min-w-0 flex-1 text-ink-primary" dir="auto">{g.texte}</label>
                <select id={`${blocId}-${g.id}`} value={choisi} disabled={!actif} onChange={(e) => onReponse?.({ liens: { ...liens, [g.id]: e.target.value } })} className="input min-h-11 w-24">
                  <option value="">—</option>
                  {props.droites.map((d, i) => <option key={d.id} value={d.id}>{lettre(i)}</option>)}
                </select>
                {juste === true && <Check className="h-5 w-5 text-succes-texte" aria-label={t("juste")} />}
                {juste === false && <span className="flex items-center gap-1 text-xs font-bold text-succes-texte"><X className="h-4 w-4 text-erreur-texte" aria-hidden />{bonne >= 0 ? t("attendu", { lettre: lettre(bonne) }) : ""}</span>}
              </li>
            );
          })}
        </ul>
        <ol className="flex flex-col gap-2" aria-label={t("colonneDroite")}>
          {props.droites.map((d, i) => (
            <li key={d.id} className="flex min-h-12 items-center gap-3 rounded-xl bg-space-surface2 px-3 py-1.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-vert font-bold text-craie">{lettre(i)}</span>
              <span className="text-ink-primary" dir="auto">{d.texte}</span>
            </li>
          ))}
        </ol>
      </div>
      {note && <p className="text-sm font-semibold text-ink-secondary">{t("score", { points: note.points, sur: note.sur })}</p>}
      <BarreVerification corrige={corrige} juste={note ? note.points === note.sur : null} onVerifier={onVerifier} onRecommencer={onRecommencer} desactive={Object.keys(liens).length === 0} />
    </div>
  );
}
