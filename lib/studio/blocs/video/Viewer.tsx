"use client";

import { useTranslations } from "next-intl";
import { Clapperboard } from "lucide-react";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import { adresseIntegree, type PropsVideo } from "./schema";

export function Viewer({ props }: ViewerProps<PropsVideo>) {
  const t = useTranslations("studio.blocs.video");
  const { adresse } = useMedias();
  const titre = props.titre || t("nom");
  const integree = adresseIntegree(props);
  const fichier = props.source === "fichier" && props.chemin ? adresse(props.chemin) : null;
  return (
    <figure className="flex flex-col gap-2">
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-encre">
        {integree ? (
          <iframe src={integree} title={titre} className="h-full w-full" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" />
        ) : fichier ? (
          <video src={fichier} controls preload="metadata" className="h-full w-full" aria-label={titre} />
        ) : (
          <div className="flex h-full items-center justify-center bg-space-surface2 text-ink-muted" role="img" aria-label={t("absente")}>
            <Clapperboard className="h-10 w-10" aria-hidden />
          </div>
        )}
      </div>
      {props.legende && <figcaption className="text-center text-sm text-ink-secondary" dir="auto">{props.legende}</figcaption>}
    </figure>
  );
}
