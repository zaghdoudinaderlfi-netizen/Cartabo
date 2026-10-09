import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { lireFeuilleDeNotes } from "@/lib/notes";
import { formaterNote } from "@/lib/notes-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { enregistrerNotesAction } from "../../../../notes-actions";

export default async function FeuilleDeNotesPage({ params }: { params: Promise<{ classeId: string; evaluationId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ classeId, evaluationId }, t, langue] = await Promise.all([params, getTranslations("notes"), getLocale()]);

  // L'évaluation vient de l'adresse : elle n'est lue que si l'enseignant donne ce cours.
  const feuille = await lireFeuilleDeNotes(etablissementDe(acces), acces.id, evaluationId);
  if (!feuille || feuille.evaluation.classeId !== classeId) notFound();
  const { evaluation, eleves, notes } = feuille;
  const saisie = new Map(notes.map((n) => [n.eleveId, n]));
  const fige = acces.isDemo || evaluation.periode.cloturee;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`/enseignant/notes/${classeId}`} className="link-muted text-sm">← {t("enseignant.retourClasse")}</Link>
        <h1 className="page-title mt-1">
          {t("enseignant.feuille")} · {isoler(evaluation.classe.nom)}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          <span dir="auto">{evaluation.titre}</span> · {nomLocalise(langue, evaluation.matiere)} · {formaterDate(langue, evaluation.date)} ·{" "}
          {nomLocalise(langue, evaluation.periode)} · {t("surBareme", { bareme: formaterNote(evaluation.bareme) })}
        </p>
      </div>

      {evaluation.periode.cloturee && (
        <p role="alert" className="card animate-fade-in-up p-4 text-sm text-ink-secondary">{t("erreurs.periodeCloturee")}</p>
      )}

      {eleves.length === 0 ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-muted">{t("enseignant.aucunEleve")}</p>
      ) : (
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <p className="mb-4 text-sm text-ink-secondary">{t("enseignant.aide")}</p>
          <FormulaireAction action={enregistrerNotesAction} className="flex flex-col gap-4">
            <fieldset disabled={fige} className="contents">
              <input type="hidden" name="evaluationId" value={evaluation.id} />
              <ul className="flex flex-col divide-y divide-space-border">
                {eleves.map((e) => {
                  const nom = nomCompletLocalise(langue, e);
                  const actuelle = saisie.get(e.id);
                  return (
                    <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
                      <span className="min-w-0 basis-full font-medium text-ink-primary sm:flex-1 sm:basis-40">{nom}</span>
                      <span className="flex items-center gap-2">
                        <input
                          name={`note-${e.id}`}
                          inputMode="decimal"
                          autoComplete="off"
                          defaultValue={actuelle?.valeur != null ? formaterNote(actuelle.valeur) : ""}
                          aria-label={t("enseignant.noteDe", { eleve: nom })}
                          className="input w-20 text-center"
                          dir="ltr"
                        />
                        <span className="text-sm text-ink-muted" dir="ltr">/ {formaterNote(evaluation.bareme)}</span>
                      </span>
                      <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-secondary">
                        <input type="checkbox" name={`absent-${e.id}`} defaultChecked={actuelle?.absent ?? false} />
                        {t("absent")}
                      </label>
                    </li>
                  );
                })}
              </ul>
              <div>
                <button type="submit" className="btn-primary">{t("enseignant.enregistrerNotes")}</button>
              </div>
            </fieldset>
          </FormulaireAction>
        </section>
      )}
    </div>
  );
}
