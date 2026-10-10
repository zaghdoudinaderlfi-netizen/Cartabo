import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { lireFeuillePourVieScolaire } from "@/lib/absences";
import { aujourdHui } from "@/lib/absences-regles";
import { lireCreneau } from "@/lib/edt";
import { formaterPlage, jourDeLaSemaine } from "@/lib/edt-regles";
import { dateIso, parserDate } from "@/lib/structure-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { corrigerAppelAction } from "../../../absences-actions";

const CHOIX = [
  { valeur: "PRESENT", cle: "present", couleur: "peer-checked:border-emerald-500/60 peer-checked:bg-emerald-500/15 peer-checked:text-emerald-600 dark:peer-checked:text-emerald-300" },
  { valeur: "ABSENCE", cle: "absent", couleur: "peer-checked:border-red-500/60 peer-checked:bg-red-500/15 peer-checked:text-red-600 dark:peer-checked:text-red-300" },
  { valeur: "RETARD", cle: "retard", couleur: "peer-checked:border-amber-500/60 peer-checked:bg-amber-500/15 peer-checked:text-amber-600 dark:peer-checked:text-amber-300" },
] as const;

// Feuille d'appel d'un cours, côté vie scolaire : elle corrige un appel
// verrouillé pour l'enseignant, ou fait celui qu'il n'a pas fait.
export default async function CorrigerAppelPage({ params, searchParams }: { params: Promise<{ creneauId: string }>; searchParams: Promise<{ date?: string }> }) {
  const acces = await exigerRole("VIE_SCOLAIRE");
  const etablissementId = etablissementDe(acces);
  const [{ creneauId }, { date: demandee }, t, ta, langue] = await Promise.all([params, searchParams, getTranslations("edt"), getTranslations("absences"), getLocale()]);
  const jour = aujourdHui();
  const date = parserDate(demandee) ?? jour;
  const creneau = await lireCreneau(etablissementId, creneauId);
  // Créneau inconnu, date à venir, ou date qui ne tombe pas le jour de ce cours.
  if (!creneau || date > jour || creneau.jour !== jourDeLaSemaine(date)) notFound();

  const { classe, matiere, enseignant } = creneau.enseignement;
  const { eleves, appel } = await lireFeuillePourVieScolaire(etablissementId, { classeId: classe.id, date, heure: creneau.heure });
  const marque = new Map(appel?.absences.map((a) => [a.eleveId, a.type]));
  const prisParUnAutreCours = !!appel?.matiereId && appel.matiereId !== matiere.id;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`/vie-scolaire/appels?date=${dateIso(date)}`} className="link-muted text-sm">← {t("suivi.titre")}</Link>
        <h1 className="page-title mt-1">{ta("appel.feuille")} · {isoler(classe.nom)}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {formaterDate(langue, date)} · <span dir="ltr">{formaterPlage(creneau)}</span> · {nomLocalise(langue, matiere)} · {nomCompletLocalise(langue, enseignant)}
        </p>
      </div>

      {prisParUnAutreCours ? (
        <p role="alert" className="card p-6 text-sm text-ink-secondary">{ta("erreurs.creneauPris")}</p>
      ) : eleves.length === 0 ? (
        <p className="card p-6 text-sm text-ink-muted">{ta("appel.aucunEleve")}</p>
      ) : (
        <section className="card animate-fade-in-up p-6">
          <p className="mb-4 text-sm text-ink-secondary">
            {appel ? t("suivi.dejaFait", { nom: appel.enseignant ? nomCompletLocalise(langue, appel.enseignant) : t("suivi.vieScolaire") }) : t("suivi.pasFait")}
          </p>
          <FormulaireAction action={corrigerAppelAction} className="flex flex-col gap-4">
            <fieldset disabled={acces.isDemo} className="contents">
              <input type="hidden" name="creneauId" value={creneau.id} />
              <input type="hidden" name="date" value={dateIso(date)} />
              <ul className="flex flex-col divide-y divide-space-border">
                {eleves.map((e) => {
                  const nom = nomCompletLocalise(langue, e);
                  const actuel = marque.get(e.id) ?? "PRESENT";
                  return (
                    <li key={e.id}>
                      <div role="radiogroup" aria-label={nom} className="flex flex-wrap items-center gap-2 py-2">
                        <span className="min-w-0 basis-full font-medium text-ink-primary sm:flex-1 sm:basis-40">{nom}</span>
                        {CHOIX.map((c) => (
                          <label key={c.valeur} className="cursor-pointer">
                            <input type="radio" name={`eleve-${e.id}`} value={c.valeur} defaultChecked={actuel === c.valeur} className="peer sr-only" />
                            <span className={`inline-flex rounded-lg border border-space-border px-3 py-1.5 text-sm text-ink-secondary transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-neon-cyan/40 ${c.couleur}`}>{ta(c.cle)}</span>
                          </label>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <button type="submit" className="btn-primary w-fit">{ta("appel.enregistrer")}</button>
            </fieldset>
          </FormulaireAction>
        </section>
      )}
    </div>
  );
}
