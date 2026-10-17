"use client";

import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import { CHOIX_MAX, CHOIX_MIN, type PropsQcm } from "./schema";

/** Identifiant libre pour un nouveau choix : a, b, c… */
function idLibre(choix: PropsQcm["choix"]): string {
  const pris = new Set(choix.map((c) => c.id));
  for (let i = 0; ; i++) {
    const id = i < 26 ? String.fromCharCode(97 + i) : `c${i}`;
    if (!pris.has(id)) return id;
  }
}

export function Editor({ props, onChange, autoFocus }: EditorProps<PropsQcm>) {
  const t = useTranslations("studio.blocs.qcm");
  const majChoix = (id: string, modif: Partial<PropsQcm["choix"][number]>) => onChange({ ...props, choix: props.choix.map((c) => (c.id === id ? { ...c, ...modif } : c)) });
  return (
    <div className="flex flex-col gap-3">
      <textarea value={props.question} autoFocus={autoFocus} maxLength={1000} rows={2} onChange={(e) => onChange({ ...props, question: e.target.value })} placeholder={t("questionExemple")} aria-label={t("question")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <p className="text-xs text-ink-muted">{t("cocherBonnes")}</p>
      <ul className="flex flex-col gap-2">
        {props.choix.map((c, i) => (
          <li key={c.id} className="flex items-center gap-2">
            <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-sauge" title={t("bonneReponse")}>
              <input type="checkbox" checked={c.correct} onChange={(e) => majChoix(c.id, { correct: e.target.checked })} aria-label={t("choixCorrect", { n: i + 1 })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
            </label>
            <input value={c.texte} maxLength={300} onChange={(e) => majChoix(c.id, { texte: e.target.value })} placeholder={t("choixN", { n: i + 1 })} aria-label={t("choixN", { n: i + 1 })} className={`input min-w-0 flex-1 ${c.correct ? "border-succes-texte/60" : ""}`} dir="auto" />
            <button type="button" onClick={() => onChange({ ...props, choix: props.choix.filter((x) => x.id !== c.id) })} disabled={props.choix.length <= CHOIX_MIN} aria-label={t("retirerChoix", { n: i + 1 })} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge hover:text-erreur-texte disabled:opacity-30">
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {props.choix.length < CHOIX_MAX && (
        <button type="button" onClick={() => onChange({ ...props, choix: [...props.choix, { id: idLibre(props.choix), texte: "", correct: false }] })} className="flex min-h-11 w-fit items-center gap-1 rounded-lg px-3 text-sm font-semibold text-vert hover:bg-sauge">
          <Plus className="h-4 w-4" aria-hidden />
          {t("ajouterChoix")}
        </button>
      )}
      <Champ libelle={t("explication")} aide={t("explicationAide")}>
        <textarea value={props.explication} maxLength={1000} rows={2} onChange={(e) => onChange({ ...props, explication: e.target.value })} className="input" dir="auto" />
      </Champ>
    </div>
  );
}

/** Réglages : mélange des choix. */
export function Reglages({ props, onChange }: EditorProps<PropsQcm>) {
  const t = useTranslations("studio.blocs.qcm");
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
      <input type="checkbox" checked={props.melanger} onChange={(e) => onChange({ ...props, melanger: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
      {t("melanger")}
    </label>
  );
}
