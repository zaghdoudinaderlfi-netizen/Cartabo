"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { EditorProps } from "../types";
import { EnvoiMedia } from "../envoi-media";
import { Champ } from "../commun";
import { Viewer } from "./Viewer";
import { lireLienVideo, type PropsVideo } from "./schema";

export function Editor({ props, onChange, langue }: EditorProps<PropsVideo>) {
  const t = useTranslations("studio.blocs.video");
  const [lien, setLien] = useState("");
  const [erreur, setErreur] = useState(false);
  const communs = { titre: props.titre, legende: props.legende };

  const valider = () => {
    if (!lien.trim()) return;
    const lu = lireLienVideo(lien);
    setErreur(!lu);
    if (lu) {
      onChange({ ...communs, ...lu });
      setLien("");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {props.source !== "aucune" && <Viewer props={props} langue={langue} blocId="" />}
      <div className="flex flex-col gap-1">
        <span className="field-label">{t("lien")}</span>
        <div className="flex flex-wrap gap-2">
          <input value={lien} onChange={(e) => { setLien(e.target.value); setErreur(false); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); valider(); } }} placeholder="https://www.youtube.com/watch?v=…" className="input min-w-0 flex-1" dir="ltr" inputMode="url" aria-invalid={erreur} />
          <button type="button" onClick={valider} className="btn-secondary min-h-11">{t("utiliserLien")}</button>
        </div>
        <span className="text-xs text-ink-muted">{t("lienAide")}</span>
        {erreur && <p role="alert" className="text-sm text-erreur-texte">{t("lienInvalide")}</p>}
      </div>
      <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("ou")}</p>
      <EnvoiMedia sorte="video" libelle={t("envoyer")} onEnvoye={(chemin) => onChange({ ...communs, source: "fichier", chemin })} />
      <Champ libelle={t("titre")} aide={t("titreAide")}>
        <input value={props.titre} maxLength={200} onChange={(e) => onChange({ ...props, titre: e.target.value })} className="input" dir="auto" />
      </Champ>
      <Champ libelle={t("legende")}>
        <input value={props.legende} maxLength={300} onChange={(e) => onChange({ ...props, legende: e.target.value })} className="input" dir="auto" />
      </Champ>
    </div>
  );
}
