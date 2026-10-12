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
import { TableauAppel } from "@/components/absences/tableau-appel";
import { corrigerAppelAction } from "../../../absences-actions";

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
              <TableauAppel eleves={eleves.map((e) => ({ id: e.id, nom: nomCompletLocalise(langue, e) }))} marques={Object.fromEntries(marque)} />
              <button type="submit" className="btn-primary w-fit">{ta("appel.enregistrer")}</button>
            </fieldset>
          </FormulaireAction>
        </section>
      )}
    </div>
  );
}
