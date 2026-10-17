"use client";

import { useTranslations } from "next-intl";
import { ImageIcon } from "lucide-react";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import type { PropsImage } from "./schema";

const LARGEUR = { petite: "max-w-xs", moyenne: "max-w-md", pleine: "max-w-full" } as const;

export function Viewer({ props }: ViewerProps<PropsImage>) {
  const t = useTranslations("studio.blocs.image");
  const { adresse } = useMedias();
  const src = props.chemin ? adresse(props.chemin) : null;
  return (
    <figure className={`mx-auto flex w-full flex-col items-center gap-2 ${LARGEUR[props.largeur]}`}>
      {src ? (
        <img src={src} alt={props.alt} className="max-h-[70vh] w-full rounded-xl object-contain" loading="lazy" />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-space-surface2 text-ink-muted" role="img" aria-label={props.alt || t("absente")}>
          <ImageIcon className="h-10 w-10" aria-hidden />
        </div>
      )}
      {props.legende && <figcaption className="text-center text-sm text-ink-secondary" dir="auto">{props.legende}</figcaption>}
    </figure>
  );
}
