import { getLocale, getTranslations } from "next-intl/server";
import { isoler, nomLocalise } from "@/i18n/config";
import type { Bulletin as DonneesBulletin } from "@/lib/bulletins";
import { formaterNote } from "@/lib/notes-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { BoutonImprimer } from "./bouton-imprimer";

/**
 * Bulletin d'UN élève pour un trimestre, imprimable. Les données sont déjà
 * calculées et filtrées par la page, selon le compte connecté.
 */
export async function Bulletin({ donnees }: { donnees: DonneesBulletin }) {
  const [t, langue] = await Promise.all([getTranslations("bulletins.bulletin"), getLocale()]);
  const { classe, periode, bulletin, avecRang, effectif } = donnees;
  const note = (valeur: number | null) => (valeur === null ? "—" : formaterNote(valeur));

  return (
    <article className="card animate-fade-in-up flex flex-col gap-5 p-6 print:border-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-space-border pb-4">
        <div>
          <p className="eyebrow">{nomLocalise(langue, classe.etablissement)}</p>
          <h2 className="section-title">
            {t("titre")} · {nomLocalise(langue, periode)}
          </h2>
          <p className="text-sm text-ink-secondary">
            <span dir="ltr">{t("annee", { annee: classe.anneeScolaire.libelle })}</span>
          </p>
        </div>
        <BoutonImprimer libelle={t("imprimer")} />
      </header>

      <div>
        <p className="text-lg font-semibold text-ink-primary">{nomCompletLocalise(langue, bulletin.eleve)}</p>
        <p className="text-sm text-ink-secondary">
          {t("classe")} : {isoler(classe.nom)} · {nomLocalise(langue, classe.niveau)}
        </p>
      </div>

      {!periode.cloturee && (
        <p role="note" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-ink-primary print:hidden">
          {t("provisoire")}
        </p>
      )}

      {bulletin.lignes.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("aucuneNote")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-ink-primary">
            <thead>
              <tr className="border-b border-space-border text-xs text-ink-secondary">
                <th className="py-2 pe-3 text-start font-medium">{t("matiere")}</th>
                <th className="py-2 pe-3 text-end font-medium">{t("coefficient")}</th>
                <th className="py-2 text-end font-medium">{t("moyenne")}</th>
              </tr>
            </thead>
            <tbody>
              {bulletin.lignes.map((l) => (
                <tr key={l.matiere.id} className="border-b border-space-border/60">
                  <td className="py-2 pe-3">{nomLocalise(langue, l.matiere)}</td>
                  <td className="py-2 pe-3 text-end" dir="ltr">{formaterNote(l.coefficient)}</td>
                  <td className="py-2 text-end font-semibold" dir="ltr">{note(l.moyenne)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-space-border p-3 text-center">
          <dt className="text-xs text-ink-secondary">{t("moyenneGenerale")}</dt>
          <dd className="font-heading text-2xl font-extrabold text-ink-primary" dir="ltr">{note(bulletin.moyenne)}</dd>
        </div>
        {avecRang && (
          <div className="rounded-xl border border-space-border p-3 text-center">
            <dt className="text-xs text-ink-secondary">{t("rang")}</dt>
            <dd className="font-heading text-lg font-bold text-ink-primary">
              {bulletin.rang === null ? "—" : t("rangSur", { rang: bulletin.rang, effectif })}
            </dd>
          </div>
        )}
        {bulletin.mention && (
          <div className="rounded-xl border border-space-border p-3 text-center">
            <dt className="text-xs text-ink-secondary">{t("mention")}</dt>
            <dd className="font-heading text-lg font-bold text-ink-primary">{nomLocalise(langue, bulletin.mention)}</dd>
          </div>
        )}
        <div className="rounded-xl border border-space-border p-3 text-center">
          <dt className="text-xs text-ink-secondary">
            {t("absences")} · {t("retards")}
          </dt>
          <dd className="font-heading text-lg font-bold text-ink-primary" dir="ltr">
            {bulletin.absences} · {bulletin.retards}
          </dd>
        </div>
      </dl>
    </article>
  );
}
