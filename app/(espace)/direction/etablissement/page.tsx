import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { NIVEAUX_TUNISIE, SECTIONS_TUNISIE, type CycleScolaire } from "@/lib/referentiel-tunisie";
import { dateIso } from "@/lib/structure-regles";
import { lireEtablissement, listerAnnees, listerNiveaux, listerSections } from "@/lib/structure";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import {
  creerAnneeAction,
  definirAnneeCouranteAction,
  definirNiveauxAction,
  definirSectionsAction,
  modifierEtablissementAction,
  modifierPeriodeAction,
  supprimerAnneeAction,
} from "../structure-actions";
import { enregistrerLogoAction } from "../import-actions";
import { couverturesDeLEtablissement } from "@/lib/couvertures-serveur";
import { ReglagesCouvertures } from "@/components/espace/reglages-couvertures";

const CYCLES: CycleScolaire[] = ["PREPARATOIRE", "PRIMAIRE", "COLLEGE", "LYCEE"];

export default async function EtablissementPage() {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, tt, langue, etablissement, annees, niveaux, sections, couvertures, tc] = await Promise.all([
    getTranslations("structure"),
    getTranslations("types"),
    getLocale(),
    lireEtablissement(etablissementId),
    listerAnnees(etablissementId),
    listerNiveaux(etablissementId),
    listerSections(etablissementId),
    couverturesDeLEtablissement(etablissementId),
    getTranslations("commun.couverture.reglages"),
  ]);
  if (!etablissement) return null;

  const niveauxOuverts = new Map(niveaux.map((n) => [n.code, n._count.classes]));
  const sectionsOuvertes = new Map(sections.map((s) => [s.code, s._count.classes]));
  const lyceeOuvert = niveaux.some((n) => n.cycle === "LYCEE");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("etablissement.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("etablissement.intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        {/* Identité */}
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{t("etablissement.identite")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{tt(etablissement.type)}</p>
          <FormulaireAction action={modifierEtablissementAction} className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("etablissement.nom")}</span>
              <input name="nom" required maxLength={80} defaultValue={etablissement.nom} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("etablissement.nomAr")}</span>
              <input name="nomAr" maxLength={80} defaultValue={etablissement.nomAr ?? ""} className="input" dir="rtl" lang="ar" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("etablissement.ville")}</span>
              <input name="ville" required maxLength={80} defaultValue={etablissement.ville} className="input" dir="auto" />
            </label>
            <div className="flex items-end">
              <button type="submit" className="btn-primary">{t("enregistrer")}</button>
            </div>
          </FormulaireAction>
        </section>

        {/* Logo */}
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{t("etablissement.logo")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("etablissement.logoIntro")}</p>
          <FormulaireAction action={enregistrerLogoAction} className="flex flex-wrap items-end gap-3">
            {etablissement.logoUrl && <img src={etablissement.logoUrl} alt="" className="h-16 w-16 rounded-lg border border-space-border object-contain" />}
            <label className="flex flex-1 flex-col gap-1">
              <span className="field-label">{t("etablissement.logoFichier")}</span>
              <input type="file" name="logo" required accept=".png,.jpg,.jpeg,.webp" className="input" />
            </label>
            <button type="submit" className="btn-secondary">{t("enregistrer")}</button>
          </FormulaireAction>
        </section>

        {/* Années scolaires et périodes */}
        <section id="annees" className="card animate-fade-in-up scroll-mt-24 p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("annees.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("annees.intro")}</p>

          {annees.length === 0 && <p className="mb-4 text-sm text-ink-muted">{t("annees.aucune")}</p>}

          <ul className="flex flex-col gap-4">
            {annees.map((annee) => (
              <li key={annee.id} className="rounded-xl border border-space-border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-ink-primary" dir="ltr">{annee.libelle}</h3>
                  {annee.courante && (
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                      {t("annees.courante")}
                    </span>
                  )}
                  <span className="text-sm text-ink-secondary">
                    {formaterDate(langue, annee.dateDebut)} – {formaterDate(langue, annee.dateFin)}
                    {" · "}
                    {t("annees.nbClasses", { n: annee._count.classes })}
                  </span>
                  <div className="ms-auto flex gap-2">
                    {!annee.courante && (
                      <FormulaireAction action={definirAnneeCouranteAction}>
                        <input type="hidden" name="id" value={annee.id} />
                        <button type="submit" className="btn-secondary">{t("annees.rendreCourante")}</button>
                      </FormulaireAction>
                    )}
                    {annee._count.classes === 0 && (
                      <FormulaireAction
                        action={supprimerAnneeAction}
                        confirmation={t("annees.confirmerSuppression", { annee: annee.libelle })}
                      >
                        <input type="hidden" name="id" value={annee.id} />
                        <button type="submit" className="btn-danger">{t("supprimer")}</button>
                      </FormulaireAction>
                    )}
                  </div>
                </div>

                <ul className="mt-3 flex flex-col gap-2">
                  {annee.periodes.map((periode) => (
                    <li key={periode.id}>
                      <FormulaireAction action={modifierPeriodeAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={periode.id} />
                        <span className="w-32 pb-2 text-sm font-medium text-ink-primary">{nomLocalise(langue, periode)}</span>
                        <label className="flex flex-col gap-1">
                          <span className="field-label">{t("annees.du")}</span>
                          <input type="date" name="dateDebut" required defaultValue={dateIso(periode.dateDebut)} disabled={periode.cloturee} className="input" />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="field-label">{t("annees.au")}</span>
                          <input type="date" name="dateFin" required defaultValue={dateIso(periode.dateFin)} disabled={periode.cloturee} className="input" />
                        </label>
                        {periode.cloturee ? (
                          <span className="pb-2 text-sm text-ink-muted">{t("annees.cloturee")}</span>
                        ) : (
                          <button type="submit" className="btn-secondary">{t("enregistrer")}</button>
                        )}
                      </FormulaireAction>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>

          <h3 className="eyebrow mb-2 mt-6">{t("annees.nouvelle")}</h3>
          <FormulaireAction action={creerAnneeAction} className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("annees.dateDebut")}</span>
              <input type="date" name="dateDebut" required className="input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("annees.dateFin")}</span>
              <input type="date" name="dateFin" required className="input" />
            </label>
            <button type="submit" className="btn-primary">{t("annees.creer")}</button>
          </FormulaireAction>
        </section>

        {/* Niveaux */}
        <section className="card animate-fade-in-up p-6 [animation-delay:120ms]">
          <h2 className="section-title mb-1">{t("niveaux.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("niveaux.intro")}</p>
          <FormulaireAction action={definirNiveauxAction} className="flex flex-col gap-4">
            {CYCLES.map((cycle) => (
              <div key={cycle}>
                <h3 className="eyebrow mb-2">{t(`cycles.${cycle}`)}</h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {NIVEAUX_TUNISIE.filter((n) => n.cycle === cycle).map((n) => (
                    <CaseReferentiel key={n.code} code={n.code} nom={nomLocalise(langue, n)} classes={niveauxOuverts.get(n.code)} libelleClasses={t} />
                  ))}
                </div>
              </div>
            ))}
            <button type="submit" className="btn-primary self-start">{t("enregistrer")}</button>
          </FormulaireAction>
        </section>

        {/* Sections du secondaire */}
        {lyceeOuvert && (
          <section className="card animate-fade-in-up p-6 [animation-delay:180ms]">
            <h2 className="section-title mb-1">{t("sections.titre")}</h2>
            <p className="mb-4 text-sm text-ink-secondary">{t("sections.intro")}</p>
            <FormulaireAction action={definirSectionsAction} className="flex flex-col gap-4">
              <div className="grid gap-2 sm:grid-cols-2">
                {SECTIONS_TUNISIE.map((s) => (
                  <CaseReferentiel key={s.code} code={s.code} nom={nomLocalise(langue, s)} classes={sectionsOuvertes.get(s.code)} libelleClasses={t} />
                ))}
              </div>
              <button type="submit" className="btn-primary self-start">{t("enregistrer")}</button>
            </FormulaireAction>
          </section>
        )}
        {/* Couvertures des tableaux de bord */}
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{tc("titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{tc("intro")}</p>
          <ReglagesCouvertures
            lignes={[
              { cle: "etablissement", nom: tc("etablissement"), code: null, photo: couvertures.etablissement },
              ...couvertures.matieres.map((m) => ({ cle: m.cle, nom: nomLocalise(langue, m), code: m.code, photo: m.photo })),
            ]}
          />
        </section>
      </fieldset>
    </div>
  );
}

/** Case d'un niveau ou d'une section du référentiel. `classes` : indéfini si fermé. */
function CaseReferentiel({
  code,
  nom,
  classes,
  libelleClasses,
}: {
  code: string;
  nom: string;
  classes: number | undefined;
  libelleClasses: (cle: "annees.nbClasses", valeurs: { n: number }) => string;
}) {
  return (
    <label className="flex items-center gap-2 rounded-lg border border-space-border px-3 py-2 text-sm text-ink-primary">
      <input type="checkbox" name="codes" value={code} defaultChecked={classes !== undefined} className="h-4 w-4" />
      <span className="flex-1">{nom}</span>
      {!!classes && <span className="text-xs text-ink-muted">{libelleClasses("annees.nbClasses", { n: classes })}</span>}
    </label>
  );
}
