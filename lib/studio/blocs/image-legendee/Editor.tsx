"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import type { EditorProps } from "../types";
import { useMedias } from "../medias-contexte";
import { EnvoiMedia } from "../envoi-media";
import { Champ } from "../commun";
import { ZONES_MAX, type PropsImageLegendee } from "./schema";

/** Image légendée : envoyer l'image, toucher l'image pour placer un repère, écrire son étiquette ; intrus facultatifs. */
export function Editor({ props, onChange }: EditorProps<PropsImageLegendee>) {
  const t = useTranslations("studio.blocs.imageLegendee");
  const { adresse } = useMedias();
  const [intrus, setIntrus] = useState(props.intrus.join(", "));
  const src = props.chemin ? adresse(props.chemin) : null;
  const libre = () => {
    const pris = new Set(props.zones.map((z) => z.id));
    let n = 1;
    while (pris.has(`r${n}`)) n++;
    return `r${n}`;
  };
  const arrondi = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;

  return (
    <div className="flex flex-col gap-3">
      <textarea value={props.consigne} maxLength={1000} rows={1} onChange={(e) => onChange({ ...props, consigne: e.target.value })} placeholder={t("consigneExemple")} aria-label={t("consigne")} className="w-full resize-y bg-transparent font-heading text-lg font-bold text-ink-primary outline-none placeholder:text-ink-muted/60" dir="auto" />
      <EnvoiMedia sorte="image" libelle={t(props.chemin ? "remplacer" : "envoyer")} onEnvoye={(chemin) => onChange({ ...props, chemin })} />
      {src && (
        <>
          <p className="text-xs text-ink-muted">{t("aidePlacer")}</p>
          <div className="relative mx-auto w-full max-w-2xl" dir="ltr">
            <img
              src={src}
              alt={props.alt}
              draggable={false}
              className={`block w-full rounded-xl ${props.zones.length < ZONES_MAX ? "cursor-crosshair" : ""}`}
              onClick={(e) => {
                if (props.zones.length >= ZONES_MAX) return;
                const cadre = e.currentTarget.getBoundingClientRect();
                onChange({ ...props, zones: [...props.zones, { id: libre(), x: arrondi(((e.clientX - cadre.left) / cadre.width) * 100), y: arrondi(((e.clientY - cadre.top) / cadre.height) * 100), etiquette: "" }] });
              }}
            />
            {props.zones.map((z, i) => (
              <span key={z.id} aria-hidden className="pointer-events-none absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-vert text-sm font-bold text-craie shadow-flottante" style={{ left: `${z.x}%`, top: `${z.y}%` }}>{i + 1}</span>
            ))}
          </div>
        </>
      )}
      {props.zones.length > 0 && (
        <ol className="flex flex-col gap-2">
          {props.zones.map((z, i) => (
            <li key={z.id} className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-vert font-bold text-craie">{i + 1}</span>
              <input value={z.etiquette} maxLength={80} onChange={(e) => onChange({ ...props, zones: props.zones.map((x) => (x.id === z.id ? { ...x, etiquette: e.target.value } : x)) })} placeholder={t("etiquetteN", { n: i + 1 })} aria-label={t("etiquetteN", { n: i + 1 })} className="input min-w-0 flex-1" dir="auto" />
              <button type="button" onClick={() => onChange({ ...props, zones: props.zones.filter((x) => x.id !== z.id) })} aria-label={t("retirerRepere", { n: i + 1 })} className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge hover:text-erreur-texte"><Trash2 className="h-4 w-4" aria-hidden /></button>
            </li>
          ))}
        </ol>
      )}
      <Champ libelle={t("alt")} aide={t("altAide")}>
        <input value={props.alt} maxLength={300} onChange={(e) => onChange({ ...props, alt: e.target.value })} className={`input ${props.chemin && !props.alt.trim() ? "border-attention-texte" : ""}`} dir="auto" />
      </Champ>
      <Champ libelle={t("intrus")} aide={t("intrusAide")}>
        <input
          value={intrus}
          onChange={(e) => {
            setIntrus(e.target.value);
            onChange({ ...props, intrus: e.target.value.split(",").map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 20) });
          }}
          className="input"
          dir="auto"
        />
      </Champ>
    </div>
  );
}
