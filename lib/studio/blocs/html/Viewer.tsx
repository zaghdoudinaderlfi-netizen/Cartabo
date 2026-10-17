"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CodeXml, Loader2 } from "lucide-react";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import { lireMessage, type PropsHtml, type ReponseHtml } from "./schema";

/**
 * La page HTML dans un cadre isolé : `sandbox` sans `allow-same-origin`, la page
 * a une origine opaque et ne peut atteindre ni le document de Cartabo, ni ses
 * cookies, ni son stockage. Le contenu est lu par une adresse signée puis
 * donné au cadre (srcdoc). Seuls les messages venus de CE cadre sont écoutés.
 */
export function Viewer({ props, reponse, onReponse, corrige }: ViewerProps<PropsHtml, ReponseHtml>) {
  const t = useTranslations("studio.blocs.html");
  const { adresse } = useMedias();
  const cadre = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const [hauteur, setHauteur] = useState(props.hauteur);
  const src = props.chemin ? adresse(props.chemin) : null;
  const rappel = useRef(onReponse);
  rappel.current = !corrige ? onReponse : undefined;

  useEffect(() => setHauteur(props.hauteur), [props.hauteur]);

  useEffect(() => {
    if (!src) return;
    let annule = false;
    setHtml(null);
    setErreur(false);
    fetch(src)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((texte) => !annule && setHtml(texte))
      .catch(() => !annule && setErreur(true));
    return () => {
      annule = true;
    };
  }, [src]);

  useEffect(() => {
    const ecouter = (e: MessageEvent) => {
      // Seulement ce cadre-ci : une autre fenêtre ne peut pas se faire passer pour lui.
      if (!cadre.current || e.source !== cadre.current.contentWindow) return;
      const m = lireMessage(e.data);
      if (!m) return;
      if (m.sorte === "hauteur") setHauteur(m.hauteur);
      else if (props.note) rappel.current?.({ score: m.score, total: m.total });
    };
    window.addEventListener("message", ecouter);
    return () => window.removeEventListener("message", ecouter);
  }, [props.note]);

  return (
    <figure className="flex flex-col gap-2">
      {props.titre && <figcaption className="font-heading text-lg font-bold text-ink-primary" dir="auto">{props.titre}</figcaption>}
      {!props.chemin ? (
        <div className="flex h-40 items-center justify-center rounded-xl bg-space-surface2 text-ink-muted" role="img" aria-label={t("absente")}><CodeXml className="h-10 w-10" aria-hidden /></div>
      ) : erreur ? (
        <p className="rounded-xl bg-erreur-fond p-4 text-sm text-erreur-texte">{t("illisible")}</p>
      ) : html === null ? (
        <div className="flex h-40 items-center justify-center rounded-xl bg-space-surface2 text-ink-muted"><Loader2 className="h-6 w-6 animate-spin" aria-label={t("chargement")} /></div>
      ) : (
        <iframe
          ref={cadre}
          title={props.titre || t("nom")}
          srcDoc={html}
          sandbox="allow-scripts allow-modals allow-forms"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="w-full rounded-xl border border-space-border bg-white"
          style={{ height: hauteur }}
        />
      )}
      {props.note && reponse && <p className="text-sm font-semibold text-ink-secondary">{t("score", { score: reponse.score, total: reponse.total })}</p>}
    </figure>
  );
}
