import { getLocale, getTranslations } from "next-intl/server";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { compterAbsencesAJustifier, listerAbsences, listerClassesDuSuivi, listerElevesDuSuivi, type FiltreAbsences } from "@/lib/absences";
import { HEURES_DE_COURS, LONGUEUR_MAX_MOTIF, aujourdHui, formaterHeure, heureDeCoursCourante } from "@/lib/absences-regles";
import { dateIso } from "@/lib/structure-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { justifierAbsenceAction, signalerAbsenceAction } from "@/app/(espace)/absences-actions";
import { EtiquetteStatut, EtiquetteType } from "./liste-absences";

const LIMITE = 200;
const STATUTS = ["NON_JUSTIFIEE", "JUSTIFIEE"] as const;
const TYPES = ["ABSENCE", "RETARD"] as const;

export type RechercheSuivi = { statut?: string; type?: string; classe?: string };

/**
 * Suivi des absences de l'établissement, commun à la vie scolaire et à la
 * direction. La page appelle sa garde de rôle AVANT de rendre ce composant, et
 * lui passe l'accès obtenu.
 */
export async function SuiviAbsences({ acces, recherche }: { acces: Acces; recherche: RechercheSuivi }) {
  const etablissementId = etablissementDe(acces);
  const [t, langue, classes, aJustifier] = await Promise.all([
    getTranslations("absences"),
    getLocale(),
    listerClassesDuSuivi(etablissementId),
    compterAbsencesAJustifier(etablissementId),
  ]);

  // Les filtres viennent de l'adresse : seules des valeurs connues sont retenues.
  const filtre: FiltreAbsences = {
    statut: STATUTS.find((s) => s === recherche.statut),
    type: TYPES.find((x) => x === recherche.type),
    classeId: classes.find((c) => c.id === recherche.classe)?.id,
  };
  const [lignes, eleves] = await Promise.all([
    listerAbsences(etablissementId, filtre),
    filtre.classeId ? listerElevesDuSuivi(etablissementId, filtre.classeId) : [],
  ]);
  const jour = dateIso(aujourdHui());

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("suivi.intro")}</p>
        <p className="mt-2 text-sm font-semibold text-ink-primary">{t("suivi.aJustifier", { n: aJustifier })}</p>
      </div>

      <form method="get" className="card grid gap-3 p-4 animate-fade-in-up sm:grid-cols-4" aria-label={t("suivi.filtres")}>
        <select name="statut" defaultValue={filtre.statut ?? ""} className="input" aria-label={t("suivi.tousStatuts")}>
          <option value="">{t("suivi.tousStatuts")}</option>
          {STATUTS.map((s) => (
            <option key={s} value={s}>{t(`statuts.${s}`)}</option>
          ))}
        </select>
        <select name="type" defaultValue={filtre.type ?? ""} className="input" aria-label={t("suivi.tousTypes")}>
          <option value="">{t("suivi.tousTypes")}</option>
          {TYPES.map((x) => (
            <option key={x} value={x}>{t(`types.${x}`)}</option>
          ))}
        </select>
        <select name="classe" defaultValue={filtre.classeId ?? ""} className="input" aria-label={t("suivi.toutesClasses")}>
          <option value="">{t("suivi.toutesClasses")}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{isoler(c.nom)}</option>
          ))}
        </select>
        <button type="submit" className="btn-secondary">{t("suivi.filtrer")}</button>
      </form>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-1">{t("signalement.titre")}</h2>
        <p className="mb-4 text-sm text-ink-secondary">{t("signalement.aide")}</p>
        {eleves.length === 0 ? (
          <p className="text-sm text-ink-muted">{t(filtre.classeId ? "appel.aucunEleve" : "signalement.choisirClasse")}</p>
        ) : (
          <fieldset disabled={acces.isDemo} className="contents">
            <FormulaireAction action={signalerAbsenceAction} className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="field-label">{t("signalement.eleve")}</span>
                <select name="eleveId" required className="input">
                  {eleves.map((e) => (
                    <option key={e.id} value={e.id}>{nomCompletLocalise(langue, e)}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("date")}</span>
                <input type="date" name="date" required defaultValue={jour} max={jour} className="input" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("heure")}</span>
                <select name="heure" defaultValue={heureDeCoursCourante()} className="input" dir="ltr">
                  {HEURES_DE_COURS.map((h) => (
                    <option key={h} value={h}>{formaterHeure(h)}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("signalement.type")}</span>
                <select name="type" className="input">
                  {TYPES.map((x) => (
                    <option key={x} value={x}>{t(`types.${x}`)}</option>
                  ))}
                </select>
              </label>
              <div className="flex items-end">
                <button type="submit" className="btn-primary">{t("signalement.bouton")}</button>
              </div>
            </FormulaireAction>
          </fieldset>
        )}
      </section>

      <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        {lignes.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("aucune")}</p>
        ) : (
          <fieldset disabled={acces.isDemo} className="contents">
            <ul className="flex flex-col divide-y divide-space-border">
              {lignes.map((l) => (
                <li key={l.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold text-ink-primary">{nomCompletLocalise(langue, l.eleve)}</span>
                    <span className="text-sm text-ink-secondary">{isoler(l.appel.classe.nom)}</span>
                    <EtiquetteType type={l.type} libelle={t(`types.${l.type}`)} />
                    <span className="ms-auto">
                      <EtiquetteStatut statut={l.statut} libelle={t(`statuts.${l.statut}`)} />
                    </span>
                  </div>
                  <p className="text-sm text-ink-secondary">
                    {formaterDate(langue, l.appel.date)} · <span dir="ltr">{formaterHeure(l.appel.heure)}</span> · {l.appel.matiere ? nomLocalise(langue, l.appel.matiere) : t("sansMatiere")}
                  </p>
                  {l.statut === "JUSTIFIEE" ? (
                    <FormulaireAction action={justifierAbsenceAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="justifiee" value="0" />
                      {l.motif && (
                        <span className="min-w-0 flex-1 text-sm text-ink-secondary" dir="auto">
                          {t("motif")} : {l.motif}
                        </span>
                      )}
                      <button type="submit" className="btn-ghost ms-auto">{t("suivi.retirer")}</button>
                    </FormulaireAction>
                  ) : (
                    <FormulaireAction action={justifierAbsenceAction} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="justifiee" value="1" />
                      <input
                        name="motif"
                        maxLength={LONGUEUR_MAX_MOTIF}
                        placeholder={t("suivi.motifExemple")}
                        aria-label={t("motif")}
                        className="input min-w-0 flex-1 basis-48"
                        dir="auto"
                      />
                      <button type="submit" className="btn-secondary">{t("suivi.justifier")}</button>
                    </FormulaireAction>
                  )}
                </li>
              ))}
            </ul>
          </fieldset>
        )}
        {lignes.length >= LIMITE && <p className="mt-4 text-xs text-ink-muted">{t("suivi.limite", { n: LIMITE })}</p>}
      </section>
    </div>
  );
}
