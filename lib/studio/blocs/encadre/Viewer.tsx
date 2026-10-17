"use client";

import { useTranslations } from "next-intl";
import type { ViewerProps } from "../types";
import { Viewer as ViewerTexte } from "../texte/Viewer";
import type { PropsEncadre } from "./schema";
import { STYLE } from "./style";

export function Viewer({ props, langue, blocId }: ViewerProps<PropsEncadre>) {
  const t = useTranslations("studio.blocs.encadre");
  const style = STYLE[props.sorte];
  const Icone = style.icone;
  return (
    <aside className={`rounded-2xl border border-s-4 ${style.cadre} p-4`} aria-label={props.titre || t(`sortes.${props.sorte}`)}>
      <p className={`mb-2 flex items-center gap-2 font-heading font-extrabold ${style.titre}`} dir="auto">
        <Icone className="h-5 w-5 shrink-0" aria-hidden />
        {props.titre || t(`sortes.${props.sorte}`)}
      </p>
      <ViewerTexte props={{ doc: props.doc }} langue={langue} blocId={blocId} />
    </aside>
  );
}
