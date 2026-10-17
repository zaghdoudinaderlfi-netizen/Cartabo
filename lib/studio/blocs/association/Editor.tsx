"use client";

import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import type { EditorProps } from "../types";
import { DROITES_MAX, GAUCHES_MAX, type PropsAssociation } from "./schema";

const libre = (pris: string[], prefixe: string) => {
  for (let i = 1; ; i++) if (!pris.includes(`${prefixe}${i}`)) return `${prefixe}${i}`;
};

/** Les paires (gauche → droite) dans l'ordre, puis les intrus de la colonne de droite. */
export function Editor({ props, onChange }: EditorProps<PropsAssociation>) {
  const t = useTranslations("studio.blocs.association");
  const droite = (id: string) => props.droites.find((d) => d.id === id);
  const intrus = props.droites.filter((d) => !props.gauches.some((g) => g.cible === d.id));
  const majDroite = (id: string, texte: string) => onChange({ ...props, droites: props.droites.map((d) => (d.id === id ? { ...d, texte } : d)) });
  const bouton = "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge hover:text-erreur-texte disabled:opacity-30";
  const pris = [...props.gauches.map((g) => g.id), ...props.droites.map((d) => d.id)];

  return (
    <div className="flex flex-col gap-3">
      <textarea value={props.consigne} maxLength={1000} rows={1} onChange={(e) => onChange({ ...props, consigne: e.target.value })} placeholder={t("consigneExemple")} aria-label={t("consigne")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <p className="text-xs text-ink-muted">{t("aidePaires")}</p>
      <ul className="flex flex-col gap-2">
        {props.gauches.map((g, i) => (
          <li key={g.id} className="flex items-center gap-2">
            <input value={g.texte} maxLength={200} onChange={(e) => onChange({ ...props, gauches: props.gauches.map((x) => (x.id === g.id ? { ...x, texte: e.target.value } : x)) })} placeholder={t("gaucheN", { n: i + 1 })} aria-label={t("gaucheN", { n: i + 1 })} className="input min-w-0 flex-1" dir="auto" />
            <span aria-hidden className="text-ink-muted">↔</span>
            <input value={droite(g.cible)?.texte ?? ""} maxLength={200} onChange={(e) => majDroite(g.cible, e.target.value)} placeholder={t("droiteN", { n: i + 1 })} aria-label={t("droiteN", { n: i + 1 })} className="input min-w-0 flex-1" dir="auto" />
            <button type="button" disabled={props.gauches.length <= 2} onClick={() => onChange({ ...props, gauches: props.gauches.filter((x) => x.id !== g.id), droites: props.droites.filter((d) => d.id !== g.cible) })} aria-label={t("retirerPaire", { n: i + 1 })} className={bouton}>
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {intrus.length > 0 && (
        <ul className="flex flex-col gap-2">
          {intrus.map((d, i) => (
            <li key={d.id} className="flex items-center gap-2">
              <input value={d.texte} maxLength={200} onChange={(e) => majDroite(d.id, e.target.value)} placeholder={t("intrusN", { n: i + 1 })} aria-label={t("intrusN", { n: i + 1 })} className="input min-w-0 flex-1" dir="auto" />
              <button type="button" disabled={props.droites.length <= 2} onClick={() => onChange({ ...props, droites: props.droites.filter((x) => x.id !== d.id) })} aria-label={t("retirerIntrus", { n: i + 1 })} className={bouton}><Trash2 className="h-4 w-4" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={props.gauches.length >= GAUCHES_MAX || props.droites.length >= DROITES_MAX} onClick={() => { const cible = libre(pris, "d"); onChange({ ...props, gauches: [...props.gauches, { id: libre(pris, "g"), texte: "", cible }], droites: [...props.droites, { id: cible, texte: "" }] }); }} className="flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-vert hover:bg-sauge disabled:opacity-40">
          <Plus className="h-4 w-4" aria-hidden />{t("ajouterPaire")}
        </button>
        <button type="button" disabled={props.droites.length >= DROITES_MAX} onClick={() => onChange({ ...props, droites: [...props.droites, { id: libre(pris, "i"), texte: "" }] })} className="flex min-h-11 items-center gap-1 rounded-lg px-3 text-sm font-semibold text-ink-secondary hover:bg-sauge disabled:opacity-40">
          <Plus className="h-4 w-4" aria-hidden />{t("ajouterIntrus")}
        </button>
      </div>
    </div>
  );
}
