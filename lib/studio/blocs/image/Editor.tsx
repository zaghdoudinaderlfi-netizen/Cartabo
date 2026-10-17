"use client";

import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { EnvoiMedia } from "../envoi-media";
import { Champ } from "../commun";
import { Viewer } from "./Viewer";
import { LARGEURS, type PropsImage } from "./schema";

export function Editor({ props, onChange, langue }: EditorProps<PropsImage>) {
  const t = useTranslations("studio.blocs.image");
  return (
    <div className="flex flex-col gap-3">
      {props.chemin && <Viewer props={props} langue={langue} blocId="" />}
      <EnvoiMedia sorte="image" libelle={t(props.chemin ? "remplacer" : "envoyer")} onEnvoye={(chemin) => onChange({ ...props, chemin })} />
      <Champ libelle={t("alt")} aide={t("altAide")}>
        <input value={props.alt} maxLength={300} onChange={(e) => onChange({ ...props, alt: e.target.value })} className={`input ${props.chemin && !props.alt.trim() ? "border-attention-texte" : ""}`} aria-required="true" dir="auto" />
      </Champ>
      <Champ libelle={t("legende")}>
        <input value={props.legende} maxLength={300} onChange={(e) => onChange({ ...props, legende: e.target.value })} className="input" dir="auto" />
      </Champ>
    </div>
  );
}

/** Réglages : la largeur de l'image. */
export function Reglages({ props, onChange }: EditorProps<PropsImage>) {
  const t = useTranslations("studio.blocs.image");
  return (
    <Champ libelle={t("largeur")}>
      <select value={props.largeur} onChange={(e) => onChange({ ...props, largeur: e.target.value as PropsImage["largeur"] })} className="input">
        {LARGEURS.map((l) => <option key={l} value={l}>{t(`largeurs.${l}`)}</option>)}
      </select>
    </Champ>
  );
}
