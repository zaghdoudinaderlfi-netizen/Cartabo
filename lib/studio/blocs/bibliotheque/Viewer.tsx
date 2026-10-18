"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Library, Maximize2 } from "lucide-react";
import { SANDBOX_PAGE } from "@/lib/cours-html/catalogue-regles";
import { useMedias } from "../medias-contexte";
import { usePontPage } from "../pont-lecteur";
import type { ViewerProps } from "../types";
import type { PropsBibliotheque } from "./schema";
import { ResumeTravail } from "./resume";

/**
 * La page dans un cadre isolé (sans allow-same-origin : elle ne lit ni la
 * session ni Cartabo). Le serveur décide du corrigé et des outils d'aide ;
 * le travail de l'élève arrive ici par messages (voir lib/cours-html/pont.ts),
 * acceptés seulement s'ils viennent de CE cadre.
 */
export function Viewer({ props, langue, blocId, reponse, onReponse, corrige }: ViewerProps<PropsBibliotheque>) {
  const t = useTranslations("studio.blocs.bibliotheque");
  const { pageBibliotheque } = useMedias();
  const cadre = useRef<HTMLIFrameElement>(null);
  const travail = usePontPage(cadre, blocId, props.languePage === "auto" ? langue : props.languePage, reponse, onReponse);

  if (!props.page) return <p className="rounded-xl bg-space-surface2 p-3 text-sm text-ink-muted">{t("absente")}</p>;
  const src = pageBibliotheque?.(props.page, props.languePage === "auto" ? langue : props.languePage);
  if (!src) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-space-surface2 p-3 text-sm text-ink-secondary">
        <Library className="h-5 w-5 text-vert" aria-hidden />
        {t("ailleurs")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <iframe
        ref={cadre}
        src={src}
        title={t("cadre")}
        sandbox={SANDBOX_PAGE}
        referrerPolicy="no-referrer"
        className="w-full rounded-2xl border border-space-border bg-white"
        style={{ height: props.hauteur }}
      />
      <a href={src} target="_blank" rel="noopener noreferrer" className="btn-secondary min-h-11 w-fit">
        <Maximize2 className="h-4 w-4" aria-hidden />
        {t("pleinEcran")}
      </a>
      {corrige && !onReponse && <ResumeTravail reponse={travail} />}
    </div>
  );
}
