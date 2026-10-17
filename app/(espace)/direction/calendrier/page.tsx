import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate } from "@/i18n/config";
import { lireCalendrier } from "@/lib/calendrier";
import { LONGUEUR_MAX_LIBELLE, semainesDeLAnnee } from "@/lib/calendrier-regles";
import { dateIso } from "@/lib/structure-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { BarreSemaines } from "@/components/edt/barre-semaines";
import { ajouterJourSansCoursAction, chargerFeriesAction, confirmerJourSansCoursAction, supprimerJourSansCoursAction } from "../calendrier-actions";

/**
 * Calendrier scolaire de l'année en cours : les jours fériés (chargés d'office
 * pour la Tunisie, les fêtes religieuses à confirmer) et les vacances, saisies
 * par la direction. Ils s'affichent dans tous les emplois du temps.
 */
export default async function CalendrierPage() {
  const acces = await exigerRole("DIRECTION");
  const [t, langue, calendrier] = await Promise.all([getTranslations("calendrier"), getLocale(), lireCalendrier(etablissementDe(acces))]);

  if (!calendrier) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <h1 className="page-title animate-fade-in-up">{t("titre")}</h1>
        <p className="card p-6 text-sm text-ink-secondary">
          {t("pasDAnnee")} <Link href="/direction/etablissement#annees" className="font-semibold underline">{t("versAnnees")}</Link>
        </p>
      </div>
    );
  }
  const { annee, jours } = calendrier;
  const bornes = { min: dateIso(annee.dateDebut), max: dateIso(annee.dateFin) };
  const nom = (j: (typeof jours)[number]) => (j.cle ? t(`feries.${j.cle}`) : j.libelle);
  const periode = (j: (typeof jours)[number]) => (j.debut.getTime() === j.fin.getTime() ? formaterDate(langue, j.debut) : t("duAu", { du: formaterDate(langue, j.debut), au: formaterDate(langue, j.fin) }));
  const aConfirmer = jours.filter((j) => j.estime).length;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro", { annee: annee.libelle })}</p>
      </div>

      <BarreSemaines semaines={semainesDeLAnnee(annee, jours)} langue={langue} />

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up flex flex-col gap-3 p-6">
          <h2 className="section-title">{t("feriesTitre")}</h2>
          <p className="text-sm text-ink-secondary">{t("feriesIntro")}</p>
          <FormulaireAction action={chargerFeriesAction}>
            <button type="submit" className="btn-primary">{t("charger")}</button>
          </FormulaireAction>
          {aConfirmer > 0 && <p className="text-sm font-semibold text-attention-texte">{t("aConfirmer", { n: aConfirmer })}</p>}
        </section>

        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{t("ajouterTitre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("ajouterIntro")}</p>
          <FormulaireAction action={ajouterJourSansCoursAction} className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("type")}</span>
              <select name="type" className="input" defaultValue="VACANCES">
                <option value="VACANCES">{t("types.VACANCES")}</option>
                <option value="FERIE">{t("types.FERIE")}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("libelle")}</span>
              <input name="libelle" required maxLength={LONGUEUR_MAX_LIBELLE} placeholder={t("libelleExemple")} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("du")}</span>
              <input type="date" name="debut" required {...bornes} className="input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("au")}</span>
              <input type="date" name="fin" {...bornes} className="input" />
              <span className="text-xs text-ink-muted">{t("auAide")}</span>
            </label>
            <div>
              <button type="submit" className="btn-primary">{t("ajouter")}</button>
            </div>
          </FormulaireAction>
        </section>

        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-4">{t("listeTitre", { n: jours.length })}</h2>
          {jours.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("vide")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-space-border">
              {jours.map((j) => (
                <li key={j.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={j.type === "FERIE" ? "badge-neutre" : "badge-succes"}>{t(`types.${j.type}`)}</span>
                    <span className="font-semibold text-ink-primary" dir="auto">{nom(j)}</span>
                    <span className="text-sm text-ink-secondary">{periode(j)}</span>
                    {j.estime && <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">{t("estime")}</span>}
                    <span className="ms-auto">
                      <FormulaireAction action={supprimerJourSansCoursAction} confirmation={t("confirmerSuppression", { nom: nom(j) })}>
                        <input type="hidden" name="id" value={j.id} />
                        <button type="submit" className="btn-ghost text-sm">{t("supprimer")}</button>
                      </FormulaireAction>
                    </span>
                  </div>
                  {j.estime && (
                    <FormulaireAction action={confirmerJourSansCoursAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={j.id} />
                      <label className="flex flex-col gap-1">
                        <span className="text-xs text-ink-muted">{t("premierJour")}</span>
                        <input type="date" name="debut" required defaultValue={dateIso(j.debut)} {...bornes} className="input" />
                      </label>
                      <button type="submit" className="btn-secondary">{t("confirmer")}</button>
                    </FormulaireAction>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </fieldset>
    </div>
  );
}
