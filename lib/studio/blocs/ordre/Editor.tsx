"use client";

import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import type { EditorProps } from "../types";
import { ELEMENTS_MAX, type PropsOrdre } from "./schema";

/** Les éléments, écrits dans le BON ordre (l'élève les recevra mélangés). */
export function Editor({ props, onChange }: EditorProps<PropsOrdre>) {
  const t = useTranslations("studio.blocs.ordre");
  const el = props.elements;
  const bouger = (i: number, sens: -1 | 1) => {
    const suite = [...el];
    [suite[i], suite[i + sens]] = [suite[i + sens], suite[i]];
    onChange({ ...props, elements: suite });
  };
  const bouton = "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge disabled:opacity-25";
  return (
    <div className="flex flex-col gap-3">
      <textarea value={props.consigne} maxLength={1000} rows={1} onChange={(e) => onChange({ ...props, consigne: e.target.value })} placeholder={t("consigneExemple")} aria-label={t("consigne")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <p className="text-xs text-ink-muted">{t("aide")}</p>
      <ol className="flex flex-col gap-2">
        {el.map((e, i) => (
          <li key={e.id} className="flex items-center gap-1">
            <span className="w-6 text-center font-bold text-ink-muted">{i + 1}</span>
            <input value={e.texte} maxLength={300} onChange={(ev) => onChange({ ...props, elements: el.map((x) => (x.id === e.id ? { ...x, texte: ev.target.value } : x)) })} placeholder={t("elementN", { n: i + 1 })} aria-label={t("elementN", { n: i + 1 })} className="input min-w-0 flex-1" dir="auto" />
            <button type="button" disabled={i === 0} onClick={() => bouger(i, -1)} aria-label={t("monter", { texte: e.texte || String(i + 1) })} className={bouton}><ArrowUp className="h-4 w-4" aria-hidden /></button>
            <button type="button" disabled={i === el.length - 1} onClick={() => bouger(i, 1)} aria-label={t("descendre", { texte: e.texte || String(i + 1) })} className={bouton}><ArrowDown className="h-4 w-4" aria-hidden /></button>
            <button type="button" disabled={el.length <= 2} onClick={() => onChange({ ...props, elements: el.filter((x) => x.id !== e.id) })} aria-label={t("retirer", { n: i + 1 })} className={`${bouton} hover:text-erreur-texte`}><Trash2 className="h-4 w-4" aria-hidden /></button>
          </li>
        ))}
      </ol>
      {el.length < ELEMENTS_MAX && (
        <button type="button" onClick={() => { const pris = new Set(el.map((e) => e.id)); let n = 1; while (pris.has(String(n))) n++; onChange({ ...props, elements: [...el, { id: String(n), texte: "" }] }); }} className="flex min-h-11 w-fit items-center gap-1 rounded-lg px-3 text-sm font-semibold text-vert hover:bg-sauge">
          <Plus className="h-4 w-4" aria-hidden />{t("ajouter")}
        </button>
      )}
    </div>
  );
}
