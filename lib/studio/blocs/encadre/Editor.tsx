"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { Editor as EditorTexte } from "../texte/Editor";
import { SORTES, type PropsEncadre } from "./schema";
import { STYLE } from "./style";

export function Editor({ props, onChange, langue, onSlash, autoFocus }: EditorProps<PropsEncadre>) {
  const t = useTranslations("studio.blocs.encadre");
  const style = STYLE[props.sorte];
  return (
    <div className={`flex flex-col gap-2 rounded-2xl border border-s-4 ${style.cadre} p-3`}>
      <SorteChoix props={props} onChange={onChange} />
      <input value={props.titre} maxLength={160} onChange={(e) => onChange({ ...props, titre: e.target.value })} placeholder={t(`sortes.${props.sorte}`)} aria-label={t("titre")} className={`w-full bg-transparent font-heading font-extrabold outline-none placeholder:opacity-60 ${style.titre}`} dir="auto" />
      <EditorTexte props={{ doc: props.doc }} onChange={({ doc }) => onChange({ ...props, doc })} langue={langue} onSlash={onSlash} autoFocus={autoFocus} />
    </div>
  );
}

function SorteChoix({ props, onChange }: Pick<EditorProps<PropsEncadre>, "props" | "onChange">) {
  const t = useTranslations("studio.blocs.encadre");
  return (
    <div role="radiogroup" aria-label={t("sorte")} className="flex flex-wrap gap-1">
      {SORTES.map((s) => {
        const Icone = STYLE[s].icone;
        return (
          <button key={s} type="button" role="radio" aria-checked={props.sorte === s} onClick={() => onChange({ ...props, sorte: s })} className={`flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-bold ${props.sorte === s ? "border-vert bg-space-surface text-vert" : "border-transparent text-ink-secondary hover:bg-space-surface/70"}`}>
            <Icone className="h-3.5 w-3.5" aria-hidden />
            {t(`sortes.${s}`)}
          </button>
        );
      })}
    </div>
  );
}

/** Réglages : la sorte d'encadré. */
export function Reglages({ props, onChange }: EditorProps<PropsEncadre>) {
  const t = useTranslations("studio.blocs.encadre");
  return (
    <label className="flex flex-col gap-1">
      <span className="field-label">{t("sorte")}</span>
      <select value={props.sorte} onChange={(e) => onChange({ ...props, sorte: e.target.value as PropsEncadre["sorte"] })} className="input">
        {SORTES.map((s) => <option key={s} value={s}>{t(`sortes.${s}`)}</option>)}
      </select>
    </label>
  );
}
