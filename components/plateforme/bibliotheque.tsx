"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Library } from "lucide-react";
import { reglerAccesBibliothequeAction } from "@/app/(espace)/plateforme/bibliotheque/actions";
import { useToast } from "@/components/ui/toast";

type Page = { id: string; titre: string; apercuFr: string | null; apercuAr: string | null; ouverteA: string[] };
type Etablissement = { id: string; nom: string };

/** Une carte par page : aperçus, établissements qui la voient (cases à cocher), tous / aucun. */
export function PagesBibliotheque({ pages, etablissements }: { pages: Page[]; etablissements: Etablissement[] }) {
  const t = useTranslations("plateforme.bibliotheque");
  const { addToast } = useToast();
  const [ouvertes, setOuvertes] = useState(() => new Map(pages.map((p) => [p.id, new Set(p.ouverteA)])));
  const [enCours, demarrer] = useTransition();

  function regler(page: string, ids: string[], ouvert: boolean) {
    const avant = ouvertes;
    const suivant = new Map(ouvertes);
    const ens = new Set(suivant.get(page));
    for (const id of ids) {
      if (ouvert) ens.add(id);
      else ens.delete(id);
    }
    suivant.set(page, ens);
    setOuvertes(suivant);
    demarrer(async () => {
      const r = await reglerAccesBibliothequeAction({ pages: [page], etablissementIds: ids, ouvert });
      if (!r.ok) {
        setOuvertes(avant);
        addToast({ type: "error", message: t("erreur") });
      }
    });
  }

  const tous = etablissements.map((e) => e.id);
  return (
    <ul className="flex flex-col gap-4">
      {pages.map((p) => {
        const ens = ouvertes.get(p.id) ?? new Set<string>();
        return (
          <li key={p.id} className="card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sauge text-vert"><Library className="h-5 w-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h2 className="font-bold text-ink-primary" dir="auto">{p.titre}</h2>
                <p className="text-xs text-ink-muted" dir="ltr">{p.id}</p>
                <p className="mt-1 text-sm text-ink-secondary">{t("ouverteA", { n: ens.size, total: etablissements.length })}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {p.apercuFr && (
                  <a href={p.apercuFr} target="_blank" rel="noopener noreferrer" className="btn-secondary min-h-11">
                    {t("apercuFr")}
                    <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                  </a>
                )}
                {p.apercuAr && (
                  <a href={p.apercuAr} target="_blank" rel="noopener noreferrer" className="btn-secondary min-h-11">
                    {t("apercuAr")}
                    <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                  </a>
                )}
              </div>
            </div>
            <fieldset className="flex flex-col gap-2" disabled={enCours}>
              <legend className="mb-1 text-sm font-semibold text-ink-primary">{t("etablissements")}</legend>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => regler(p.id, tous, true)} className="btn-secondary min-h-11" disabled={ens.size === tous.length}>{t("tous")}</button>
                <button type="button" onClick={() => regler(p.id, tous, false)} className="btn-secondary min-h-11" disabled={ens.size === 0}>{t("aucun")}</button>
              </div>
              <div className="grid gap-1 sm:grid-cols-2">
                {etablissements.map((e) => (
                  <label key={e.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 hover:bg-sauge/50">
                    <input type="checkbox" checked={ens.has(e.id)} onChange={(ev) => regler(p.id, [e.id], ev.target.checked)} className="h-5 w-5 accent-[rgb(var(--vert))]" />
                    <span className="text-sm text-ink-primary" dir="auto">{e.nom}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        );
      })}
    </ul>
  );
}
