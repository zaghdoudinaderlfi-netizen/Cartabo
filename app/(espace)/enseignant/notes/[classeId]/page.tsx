import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { aujourdHui } from "@/lib/absences-regles";
import { listerTypes } from "@/lib/bulletins";
import { listerEvaluationsDeLEnseignant } from "@/lib/notes";
import { BAREME_MAX, BAREME_PAR_DEFAUT, LONGUEUR_MAX_TITRE, formaterNote, periodeDeLaDate } from "@/lib/notes-regles";
import { dateIso } from "@/lib/structure-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { creerEvaluationAction, modifierEvaluationAction, supprimerEvaluationAction } from "../../../notes-actions";

export default async function NotesDUneClassePage({ params }: { params: Promise<{ classeId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ classeId }, t, langue] = await Promise.all([params, getTranslations("notes"), getLocale()]);

  // La classe vient de l'adresse : elle n'est lue que si l'enseignant y enseigne.
  const [donnees, types] = await Promise.all([
    listerEvaluationsDeLEnseignant(etablissementDe(acces), acces.id, classeId),
    listerTypes(etablissementDe(acces)),
  ]);
  if (!donnees) notFound();
  const { classe, matieres, periodes, evaluations, nbEleves } = donnees;

  const jour = aujourdHui();
  const bornes = { min: dateIso(classe.anneeScolaire.dateDebut), max: dateIso(classe.anneeScolaire.dateFin) };
  // Pendant les vacances, le champ date reste vide : une évaluation se place dans un trimestre.
  const dateParDefaut = periodeDeLaDate(jour, periodes) ? dateIso(jour) : "";

  /** Champs communs à la création et à la modification d'une évaluation. */
  function Champs({ evaluation }: { evaluation?: (typeof evaluations)[number] }) {
    return (
      <>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">{t("intitule")}</span>
          <input
            name="titre"
            required
            maxLength={LONGUEUR_MAX_TITRE}
            defaultValue={evaluation?.titre}
            placeholder={evaluation ? undefined : t("enseignant.intituleExemple")}
            className="input"
            dir="auto"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("date")}</span>
          <input type="date" name="date" required defaultValue={evaluation ? dateIso(evaluation.date) : dateParDefaut} {...bornes} className="input" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("bareme")}</span>
          <input
            name="bareme"
            inputMode="decimal"
            required
            defaultValue={formaterNote(evaluation?.bareme ?? BAREME_PAR_DEFAUT)}
            className="input"
            dir="ltr"
            title={`1 – ${BAREME_MAX}`}
          />
        </label>
        {types.length > 0 && (
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="field-label">{t("type")}</span>
            <select name="typeId" defaultValue={evaluation?.type?.id ?? ""} className="input">
              <option value="">{t("sansType")}</option>
              {types.map((x) => (
                <option key={x.id} value={x.id}>
                  {nomLocalise(langue, x)} (× {formaterNote(x.poids)})
                </option>
              ))}
            </select>
          </label>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/enseignant/notes" className="link-muted text-sm">← {t("enseignant.retourClasses")}</Link>
        <h1 className="page-title mt-1">
          {t("titre")} · {isoler(classe.nom)}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("sansMoyenne")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-4">{t("enseignant.nouvelle")}</h2>
          <FormulaireAction action={creerEvaluationAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="classeId" value={classe.id} />
            {matieres.length === 1 ? (
              <input type="hidden" name="matiereId" value={matieres[0].id} />
            ) : (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="field-label">{t("matiere")}</span>
                <select name="matiereId" required className="input">
                  {matieres.map((m) => (
                    <option key={m.id} value={m.id}>{nomLocalise(langue, m)}</option>
                  ))}
                </select>
              </label>
            )}
            <Champs />
            <div className="flex items-end sm:col-span-2">
              <button type="submit" className="btn-primary">{t("enseignant.creer")}</button>
            </div>
          </FormulaireAction>
        </section>

        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-4">{t("enseignant.evaluations")}</h2>
          {evaluations.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("enseignant.aucune")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-space-border">
              {evaluations.map((e) => (
                <li key={e.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink-primary" dir="auto">{e.titre}</p>
                      <p className="text-sm text-ink-secondary">
                        {nomLocalise(langue, e.matiere)}
                        {e.type && ` · ${nomLocalise(langue, e.type)}`} · {formaterDate(langue, e.date)} · {nomLocalise(langue, e.periode)} ·{" "}
                        {t("surBareme", { bareme: formaterNote(e.bareme) })}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {t("enseignant.saisies", { n: e._count.notes, total: nbEleves })}
                        {e.periode.cloturee && ` · ${t("cloture")}`}
                      </p>
                    </div>
                    <Link href={`/enseignant/notes/${classe.id}/${e.id}`} className="btn-primary">{t("enseignant.saisir")}</Link>
                  </div>
                  {!e.periode.cloturee && (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm text-neon-cyan">{t("enseignant.modifier")}</summary>
                      <div className="mt-3 flex flex-col gap-3">
                        <FormulaireAction action={modifierEvaluationAction} className="grid gap-3 sm:grid-cols-2">
                          <input type="hidden" name="id" value={e.id} />
                          <Champs evaluation={e} />
                          <div className="flex items-end sm:col-span-2">
                            <button type="submit" className="btn-secondary">{t("enseignant.enregistrer")}</button>
                          </div>
                        </FormulaireAction>
                        <FormulaireAction
                          action={supprimerEvaluationAction}
                          confirmation={t("enseignant.confirmerSuppression", { titre: e.titre })}
                        >
                          <input type="hidden" name="id" value={e.id} />
                          <button type="submit" className="btn-danger">{t("enseignant.supprimer")}</button>
                        </FormulaireAction>
                      </div>
                    </details>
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
