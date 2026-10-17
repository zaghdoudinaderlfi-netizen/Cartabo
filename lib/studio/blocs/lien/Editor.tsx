"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import { lireAdresse, type PropsLien } from "./schema";

export function Editor({ props, onChange, autoFocus }: EditorProps<PropsLien>) {
  const t = useTranslations("studio.blocs.lien");
  const [saisie, setSaisie] = useState(props.url);
  const lue = lireAdresse(saisie);
  const invalide = saisie.trim() !== "" && !lue;
  return (
    <div className="flex flex-col gap-3">
      <Champ libelle={t("adresse")}>
        <input
          value={saisie}
          autoFocus={autoFocus}
          maxLength={2000}
          inputMode="url"
          onChange={(e) => {
            setSaisie(e.target.value);
            const url = lireAdresse(e.target.value) ?? "";
            if (url !== props.url) onChange({ ...props, url });
          }}
          placeholder="https://…"
          aria-invalid={invalide}
          className={`input ${invalide ? "border-erreur-texte" : ""}`}
          dir="ltr"
        />
      </Champ>
      {invalide && <p role="alert" className="-mt-2 text-sm text-erreur-texte">{t("invalide")}</p>}
      <Champ libelle={t("libelle")}>
        <input value={props.libelle} maxLength={160} onChange={(e) => onChange({ ...props, libelle: e.target.value })} placeholder={t("libelleExemple")} className="input" dir="auto" />
      </Champ>
      <Champ libelle={t("champDescription")}>
        <input value={props.description} maxLength={300} onChange={(e) => onChange({ ...props, description: e.target.value })} className="input" dir="auto" />
      </Champ>
    </div>
  );
}

/** Réglages : bouton ou carte. */
export function Reglages({ props, onChange }: EditorProps<PropsLien>) {
  const t = useTranslations("studio.blocs.lien");
  return (
    <Champ libelle={t("style")}>
      <select value={props.style} onChange={(e) => onChange({ ...props, style: e.target.value === "bouton" ? "bouton" : "carte" })} className="input">
        <option value="carte">{t("styles.carte")}</option>
        <option value="bouton">{t("styles.bouton")}</option>
      </select>
    </Champ>
  );
}
