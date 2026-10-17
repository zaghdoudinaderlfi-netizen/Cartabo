"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { pagesBibliothequeAction } from "@/app/(espace)/enseignant/studio/actions";
import type { EditorProps } from "../types";
import { Champ } from "../commun";
import { HAUTEURS, type PropsBibliotheque } from "./schema";

type PageProposee = Awaited<ReturnType<typeof pagesBibliothequeAction>>[number];

export function Editor({ props, onChange, autoFocus }: EditorProps<PropsBibliotheque>) {
  const t = useTranslations("studio.blocs.bibliotheque");
  const locale = useLocale();
  const [pages, setPages] = useState<PageProposee[] | null>(null);

  useEffect(() => {
    let actif = true;
    pagesBibliothequeAction().then((p) => actif && setPages(p), () => actif && setPages([]));
    return () => {
      actif = false;
    };
  }, []);

  const titre = (p: PageProposee) => (locale === "ar" ? p.titreAr ?? p.titreFr : p.titreFr ?? p.titreAr) ?? p.id;
  const choisie = pages?.find((p) => p.id === props.page);

  if (pages === null) return <p className="text-sm text-ink-muted">{t("chargement")}</p>;
  if (pages.length === 0 && !props.page) return <p className="rounded-xl bg-space-surface2 p-3 text-sm text-ink-secondary">{t("aucunePage")}</p>;

  return (
    <div className="flex flex-col gap-3">
      <Champ libelle={t("page")}>
        <select value={props.page} autoFocus={autoFocus} onChange={(e) => onChange({ ...props, page: e.target.value })} className="input">
          <option value="">{t("choisir")}</option>
          {pages.map((p) => (
            <option key={p.id} value={p.id}>
              {titre(p)}
              {p.fr && p.ar ? ` (${t("bilingue")})` : p.ar ? " (ع)" : ""}
            </option>
          ))}
          {props.page && !choisie && <option value={props.page}>{t("plusDisponible")}</option>}
        </select>
      </Champ>
      {props.page && !choisie && <p role="alert" className="-mt-2 text-sm text-attention-texte">{t("plusDisponibleAide")}</p>}
      <p className="text-sm text-ink-muted">{t("aide")}</p>
    </div>
  );
}

/** Réglages : langue imposée, hauteur du cadre. */
export function Reglages({ props, onChange }: EditorProps<PropsBibliotheque>) {
  const t = useTranslations("studio.blocs.bibliotheque");
  return (
    <div className="flex flex-col gap-3">
      <Champ libelle={t("langue")}>
        <select value={props.languePage} onChange={(e) => onChange({ ...props, languePage: e.target.value === "fr" || e.target.value === "ar" ? e.target.value : "auto" })} className="input">
          <option value="auto">{t("langues.auto")}</option>
          <option value="fr">{t("langues.fr")}</option>
          <option value="ar">{t("langues.ar")}</option>
        </select>
      </Champ>
      <Champ libelle={t("hauteur")}>
        <select value={props.hauteur} onChange={(e) => onChange({ ...props, hauteur: Number(e.target.value) })} className="input">
          {HAUTEURS.map((h) => (
            <option key={h} value={h}>{t(`hauteurs.${h}`)}</option>
          ))}
        </select>
      </Champ>
    </div>
  );
}
