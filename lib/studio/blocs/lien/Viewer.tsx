"use client";

import { useTranslations } from "next-intl";
import { ExternalLink, Link2 } from "lucide-react";
import type { ViewerProps } from "../types";
import { siteDe, type PropsLien } from "./schema";

export function Viewer({ props }: ViewerProps<PropsLien>) {
  const t = useTranslations("studio.blocs.lien");
  if (!props.url) return <p className="rounded-xl bg-space-surface2 p-3 text-sm text-ink-muted">{t("absent")}</p>;
  const libelle = props.libelle || siteDe(props.url);
  if (props.style === "bouton") {
    return (
      <a href={props.url} target="_blank" rel="noopener noreferrer" className="btn-primary min-h-11 w-fit" dir="auto">
        {libelle}
        <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
        <span className="sr-only">{t("nouvelOnglet")}</span>
      </a>
    );
  }
  return (
    <a href={props.url} target="_blank" rel="noopener noreferrer" className="flex min-h-16 items-center gap-3 rounded-2xl border border-space-border bg-space-surface p-4 hover:border-vert/60 hover:bg-sauge/40">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mod-liens-fond text-mod-liens"><Link2 className="h-5 w-5" aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-ink-primary" dir="auto">{libelle}</span>
        {props.description && <span className="block text-sm text-ink-secondary" dir="auto">{props.description}</span>}
        <span className="block truncate text-xs text-ink-muted" dir="ltr">{siteDe(props.url)}</span>
      </span>
      <ExternalLink className="h-4 w-4 shrink-0 text-ink-muted rtl:-scale-x-100" aria-hidden />
      <span className="sr-only">{t("nouvelOnglet")}</span>
    </a>
  );
}
