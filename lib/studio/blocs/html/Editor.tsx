"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import type { EditorProps } from "../types";
import { useMedias } from "../medias-contexte";
import { EnvoiMedia } from "../envoi-media";
import { Champ } from "../commun";
import { SORTES_MEDIA } from "../../medias";
import { ViewerBrut } from "./Viewer";
import type { PropsHtml } from "./schema";

/** Envoyer un fichier .html, ou coller le code d'une page ; l'aperçu tourne dans le même cadre isolé que chez l'élève. */
export function Editor({ props, onChange, langue }: EditorProps<PropsHtml>) {
  const t = useTranslations("studio.blocs.html");
  const { envoyer } = useMedias();
  const [code, setCode] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function utiliserCode() {
    setErreur(null);
    if (!code.trim() || !envoyer) return;
    const fichier = new File([code], "page.html", { type: "text/html" });
    if (fichier.size > SORTES_MEDIA.html.tailleMax) return setErreur(t("tropGros"));
    setEnvoi(true);
    const r = await envoyer(fichier, "html");
    setEnvoi(false);
    if (r.ok) {
      onChange({ ...props, chemin: r.chemin });
      setCode("");
    } else setErreur(t("echec"));
  }

  return (
    <div className="flex flex-col gap-3">
      <Champ libelle={t("titre")}>
        <input value={props.titre} maxLength={200} onChange={(e) => onChange({ ...props, titre: e.target.value })} className="input" dir="auto" />
      </Champ>
      {props.chemin && <ViewerBrut props={props} langue={langue} blocId="" />}
      <EnvoiMedia sorte="html" libelle={t(props.chemin ? "remplacer" : "envoyer")} onEnvoye={(chemin) => onChange({ ...props, chemin })} />
      <Champ libelle={t("coller")} aide={t("collerAide")}>
        <textarea value={code} onChange={(e) => setCode(e.target.value)} rows={5} placeholder="<!doctype html>…" className="input font-mono text-xs" dir="ltr" spellCheck={false} />
      </Champ>
      <button type="button" onClick={() => void utiliserCode()} disabled={envoi || !code.trim()} className="btn-secondary min-h-11 w-fit">
        {envoi && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {t("utiliserCode")}
      </button>
      {erreur && <p role="alert" className="text-sm text-erreur-texte">{erreur}</p>}
      <label className="flex min-h-11 items-start gap-2 rounded-xl border border-space-border p-3 text-sm text-ink-primary">
        <input type="checkbox" checked={props.outils === true} onChange={(e) => onChange({ ...props, outils: e.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[rgb(var(--vert))]" />
        <span>
          <span className="block font-semibold">{t("outils")}</span>
          <span className="block text-xs text-ink-secondary">{t("outilsAide")}</span>
        </span>
      </label>
    </div>
  );
}

/** Réglages : hauteur du cadre, score envoyé par la page. */
export function Reglages({ props, onChange }: EditorProps<PropsHtml>) {
  const t = useTranslations("studio.blocs.html");
  return (
    <div className="flex flex-col gap-3">
      <Champ libelle={t("hauteur")}>
        <input type="number" min={200} max={3000} step={50} value={props.hauteur} onChange={(e) => onChange({ ...props, hauteur: Math.max(200, Math.min(3000, Math.round(Number(e.target.value) || 600))) })} className="input" />
      </Champ>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink-primary">
        <input type="checkbox" checked={props.note} onChange={(e) => onChange({ ...props, note: e.target.checked })} className="h-5 w-5 accent-[rgb(var(--vert))]" />
        {t("noter")}
      </label>
      <p className="text-xs text-ink-muted">{t("noterAide")}</p>
    </div>
  );
}
