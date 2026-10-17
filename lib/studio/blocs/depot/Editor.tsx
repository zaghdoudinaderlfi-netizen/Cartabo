"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import { NOMS_FORMATS, TAILLE_MAX_MO, type PropsDepot } from "./schema";

export function Editor({ props, onChange, autoFocus }: EditorProps<PropsDepot>) {
  const t = useTranslations("studio.blocs.depot");
  return (
    <div className="flex flex-col gap-2">
      <textarea value={props.consigne} autoFocus={autoFocus} maxLength={2000} rows={2} onChange={(e) => onChange({ ...props, consigne: e.target.value })} placeholder={t("exemple")} aria-label={t("consigne")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <p className="text-xs text-ink-muted">{t("permis", { formats: props.formats.map((f) => t(`formats.${f}`)).join(", "), max: props.tailleMaxMo, n: props.fichiersMax })}</p>
    </div>
  );
}

/** Réglages : formats, taille, nombre de fichiers, caméra, barème. */
export function Reglages({ props, onChange }: EditorProps<PropsDepot>) {
  const t = useTranslations("studio.blocs.depot");
  const entier = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v) || min)));
  return (
    <div className="flex flex-col gap-3">
      <fieldset className="flex flex-col gap-1">
        <legend className="field-label">{t("formatsPermis")}</legend>
        {NOMS_FORMATS.map((f) => (
          <label key={f} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
            <input
              type="checkbox"
              checked={props.formats.includes(f)}
              disabled={props.formats.length === 1 && props.formats.includes(f)}
              onChange={(e) => onChange({ ...props, formats: e.target.checked ? [...props.formats, f] : props.formats.filter((x) => x !== f) })}
              className="h-5 w-5 accent-[rgb(var(--vert))]"
            />
            {t(`formats.${f}`)}
          </label>
        ))}
      </fieldset>
      <Champ libelle={t("tailleMax")} aide={t("tailleMaxAide", { max: TAILLE_MAX_MO })}>
        <input type="number" min={1} max={TAILLE_MAX_MO} value={props.tailleMaxMo} onChange={(e) => onChange({ ...props, tailleMaxMo: entier(e.target.value, 1, TAILLE_MAX_MO) })} className="input" />
      </Champ>
      <Champ libelle={t("fichiersMax")}>
        <input type="number" min={1} max={10} value={props.fichiersMax} onChange={(e) => onChange({ ...props, fichiersMax: entier(e.target.value, 1, 10) })} className="input" />
      </Champ>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={props.camera} onChange={(e) => onChange({ ...props, camera: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
        {t("camera")}
      </label>
      <Champ libelle={t("bareme")}>
        <input type="number" min={0} max={100} value={props.bareme} onChange={(e) => onChange({ ...props, bareme: entier(e.target.value, 0, 100) })} className="input" />
      </Champ>
    </div>
  );
}
