"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CodeXml, Loader2, Maximize2 } from "lucide-react";
import { SANDBOX_PAGE } from "@/lib/cours-html/catalogue-regles";
import { usePontPage } from "../pont-lecteur";
import { ResumeTravail } from "../bibliotheque/resume";
import type { ReponseBibliotheque } from "../bibliotheque/schema";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import { lireMessage, type PropsHtml, type ReponseHtml } from "./schema";

/**
 * La page HTML dans un cadre isolé : `sandbox` sans `allow-same-origin`, la page
 * a une origine opaque et ne peut atteindre ni le document de Cartabo, ni ses
 * cookies, ni son stockage. Le contenu est lu par une adresse signée puis
 * donné au cadre (srcdoc). Seuls les messages venus de CE cadre sont écoutés.
 */
export function Viewer(p: ViewerProps<PropsHtml, ReponseHtml>) {
  return p.props.outils ? <ViewerOutille {...p} /> : <ViewerBrut {...p} />;
}

/** Page envoyée telle quelle (blocs créés avant les outils de Cartabo, ou option décochée). */
export function ViewerBrut({ props, reponse, onReponse, corrige }: ViewerProps<PropsHtml, ReponseHtml>) {
  const t = useTranslations("studio.blocs.html");
  const { adresse } = useMedias();
  const cadre = useRef<HTMLIFrameElement>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const [hauteur, setHauteur] = useState(props.hauteur);
  const src = props.chemin ? adresse(props.chemin) : null;
  const rappel = useRef(onReponse);
  rappel.current = !corrige ? onReponse : undefined;
  const reponseActuelle = useRef(reponse);
  reponseActuelle.current = reponse;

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
      else if (props.note) rappel.current?.({ ...(reponseActuelle.current ?? {}), score: m.score, total: m.total });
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
      {props.note && reponse?.score !== undefined && reponse.total !== undefined && <p className="text-sm font-semibold text-ink-secondary">{t("score", { score: reponse.score, total: reponse.total })}</p>}
    </figure>
  );
}

/**
 * Page avec les outils de Cartabo (niveau B) : préparée par le serveur (route
 * /page-html, corrigé retiré, outils d'aide), sans aucune connexion réseau, et
 * reliée au lecteur par messages (sauvegarde, dépôt, avis, difficultés ; score
 * et hauteur comme avant). Seuls les messages venus de CE cadre sont écoutés.
 */
function ViewerOutille({ props, langue, blocId, reponse, onReponse, corrige }: ViewerProps<PropsHtml, ReponseHtml>) {
  const t = useTranslations("studio.blocs.html");
  const tb = useTranslations("studio.blocs.bibliotheque");
  const { pageEnseignant } = useMedias();
  const cadre = useRef<HTMLIFrameElement>(null);
  const [hauteur, setHauteur] = useState(props.hauteur);
  const enregistrer = !corrige ? onReponse : undefined;
  const travail = usePontPage(cadre, blocId, langue, reponse, enregistrer as ((r: ReponseBibliotheque) => void) | undefined);
  const suite = useRef({ enregistrer, travail });
  suite.current = { enregistrer, travail };

  useEffect(() => setHauteur(props.hauteur), [props.hauteur]);
  useEffect(() => {
    const ecouter = (e: MessageEvent) => {
      if (!cadre.current || e.source !== cadre.current.contentWindow) return;
      const m = lireMessage(e.data);
      if (!m) return;
      if (m.sorte === "hauteur") setHauteur(m.hauteur);
      else if (props.note) suite.current.enregistrer?.({ ...suite.current.travail, score: m.score, total: m.total });
    };
    window.addEventListener("message", ecouter);
    return () => window.removeEventListener("message", ecouter);
  }, [props.note]);

  const src = props.chemin ? pageEnseignant?.(blocId, langue) : null;
  return (
    <figure className="flex flex-col gap-2">
      {props.titre && <figcaption className="font-heading text-lg font-bold text-ink-primary" dir="auto">{props.titre}</figcaption>}
      {!props.chemin ? (
        <div className="flex h-40 items-center justify-center rounded-xl bg-space-surface2 text-ink-muted" role="img" aria-label={t("absente")}><CodeXml className="h-10 w-10" aria-hidden /></div>
      ) : !src ? (
        <p className="rounded-xl bg-space-surface2 p-3 text-sm text-ink-secondary">{tb("ailleurs")}</p>
      ) : (
        <>
          <iframe ref={cadre} title={props.titre || t("nom")} src={src} sandbox={SANDBOX_PAGE} referrerPolicy="no-referrer" className="w-full rounded-xl border border-space-border bg-white" style={{ height: hauteur }} />
          <a href={src} target="_blank" rel="noopener noreferrer" className="btn-secondary min-h-11 w-fit">
            <Maximize2 className="h-4 w-4" aria-hidden />
            {tb("pleinEcran")}
          </a>
        </>
      )}
      {props.note && reponse?.score !== undefined && reponse.total !== undefined && <p className="text-sm font-semibold text-ink-secondary">{t("score", { score: reponse.score, total: reponse.total })}</p>}
      {corrige && !onReponse && <ResumeTravail reponse={travail} />}
    </figure>
  );
}
