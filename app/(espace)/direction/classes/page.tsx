import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { listerAnnees, listerClasses, listerNiveaux, listerSections } from "@/lib/structure";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { creerClasseAction, supprimerClasseAction } from "../structure-actions";

export default async function ClassesPage({ searchParams }: { searchParams: Promise<{ annee?: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, langue, annees, niveaux, sections, { annee: anneeDemandee }] = await Promise.all([
    getTranslations("structure"),
    getLocale(),
    listerAnnees(etablissementId),
    listerNiveaux(etablissementId),
    listerSections(etablissementId),
    searchParams,
  ]);

  // L'année vient de l'adresse : on ne retient qu'une année de cet établissement.
  const annee = annees.find((a) => a.id === anneeDemandee) ?? annees.find((a) => a.courante) ?? annees[0];
  const classes = annee ? await listerClasses(etablissementId, annee.id) : [];
  const lyceeOuvert = niveaux.some((n) => n.cycle === "LYCEE") && sections.length > 0;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("classes.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("classes.intro")}</p>
      </div>

      {!annee || niveaux.length === 0 ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-secondary">
          {t(!annee ? "classes.aucuneAnnee" : "classes.aucunNiveau")}{" "}
          <Link href="/direction/etablissement" className="font-semibold text-neon-cyan underline">
            {t("etablissement.titre")}
          </Link>
        </p>
      ) : (
        <fieldset disabled={acces.isDemo} className="contents">
          {annees.length > 1 && (
            <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("annees.titre")}>
              {annees.map((a) => (
                <Link
                  key={a.id}
                  href={`/direction/classes?annee=${a.id}`}
                  aria-current={a.id === annee.id ? "page" : undefined}
                  className={a.id === annee.id ? "btn-primary" : "btn-secondary"}
                  dir="ltr"
                >
                  {a.libelle}
                </Link>
              ))}
            </nav>
          )}

          <section className="card animate-fade-in-up p-6">
            <h2 className="section-title mb-4">
              {t("classes.nouvelle")} <span dir="ltr">· {annee.libelle}</span>
            </h2>
            <FormulaireAction action={creerClasseAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="anneeScolaireId" value={annee.id} />
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("classes.niveau")}</span>
                <select name="niveauId" required className="input">
                  {niveaux.map((n) => (
                    <option key={n.id} value={n.id}>{nomLocalise(langue, n)}</option>
                  ))}
                </select>
              </label>
              {lyceeOuvert && (
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("classes.section")}</span>
                  <select name="sectionId" className="input">
                    <option value="">{t("classes.sansSection")}</option>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>{nomLocalise(langue, s)}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("classes.nom")}</span>
                <input name="nom" required maxLength={80} placeholder={t("classes.nomExemple")} className="input" dir="auto" />
              </label>
              <div className="flex items-end">
                <button type="submit" className="btn-primary">{t("classes.creer")}</button>
              </div>
            </FormulaireAction>
          </section>

          <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
            <h2 className="section-title mb-4">
              {t("classes.liste")} <span dir="ltr">· {annee.libelle}</span>
            </h2>
            {classes.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("classes.aucune")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-space-border">
                {classes.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/direction/classes/${c.id}`} className="font-semibold text-ink-primary hover:text-neon-cyan">
                        {isoler(c.nom)}
                      </Link>
                      <p className="text-sm text-ink-secondary">
                        {[nomLocalise(langue, c.niveau), c.section && nomLocalise(langue, c.section)].filter(Boolean).join(" · ")}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {t("classes.nbEleves", { n: c._count.eleves })} · {t("classes.nbEnseignements", { n: c._count.enseignements })}
                      </p>
                    </div>
                    <Link href={`/direction/classes/${c.id}`} className="btn-secondary">{t("classes.enseignants")}</Link>
                    {c._count.eleves === 0 && (
                      <FormulaireAction
                        action={supprimerClasseAction}
                        confirmation={t("classes.confirmerSuppression", { classe: c.nom })}
                      >
                        <input type="hidden" name="id" value={c.id} />
                        <button type="submit" className="btn-danger">{t("supprimer")}</button>
                      </FormulaireAction>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </fieldset>
      )}
    </div>
  );
}
