import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { lireFeuilleAppel } from "@/lib/absences";
import {
  HEURES_DE_COURS,
  JOURS_DE_CORRECTION,
  aujourdHui,
  formaterHeure,
  heureDeCoursCourante,
  parserHeure,
  validerDateAppel,
} from "@/lib/absences-regles";
import { edtDeLEnseignant, regleDAppel } from "@/lib/edt";
import { formaterPlage, jourDeLaSemaine } from "@/lib/edt-regles";
import { dateIso, parserDate } from "@/lib/structure-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { enregistrerAppelAction } from "../../../absences-actions";

const CHOIX = [
  { valeur: "PRESENT", cle: "present", couleur: "peer-checked:border-emerald-500/60 peer-checked:bg-emerald-500/15 peer-checked:text-emerald-600 dark:peer-checked:text-emerald-300" },
  { valeur: "ABSENCE", cle: "absent", couleur: "peer-checked:border-red-500/60 peer-checked:bg-red-500/15 peer-checked:text-red-600 dark:peer-checked:text-red-300" },
  { valeur: "RETARD", cle: "retard", couleur: "peer-checked:border-amber-500/60 peer-checked:bg-amber-500/15 peer-checked:text-amber-600 dark:peer-checked:text-amber-300" },
] as const;

export default async function FeuilleAppelPage({
  params,
  searchParams,
}: {
  params: Promise<{ classeId: string }>;
  searchParams: Promise<{ date?: string; heure?: string }>;
}) {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const [{ classeId }, demande, t, langue] = await Promise.all([params, searchParams, getTranslations("absences"), getLocale()]);

  const jour = aujourdHui();
  const date = parserDate(demande.date) ?? jour;
  const heure = parserHeure(demande.heure) ?? heureDeCoursCourante();

  // La classe vient de l'adresse : elle n'est lue que si l'enseignant y enseigne.
  const feuille = await lireFeuilleAppel(etablissementId, acces.id, { classeId, date, heure });
  if (!feuille) notFound();
  const { classe, matieres, eleves, appel } = feuille;

  // Avec un emploi du temps, l'appel ne se fait que sur l'un de ses créneaux, pendant le cours.
  const edt = await edtDeLEnseignant(etablissementId, acces.id);
  const creneau = edt.find((c) => c.jour === jourDeLaSemaine(date) && c.heure === heure && c.enseignement.classe.id === classe.id);
  const blocage = edt.length === 0 ? null : !creneau ? ("horsEmploiDuTemps" as const) : await regleDAppel(etablissementId, acces.id, { classeId: classe.id, matiereId: creneau.enseignement.matiere.id, date, heure });

  const erreurDate = validerDateAppel(date, classe.anneeScolaire, jour);
  // Créneau déjà pris par un cours que cet enseignant ne donne pas à cette classe.
  const prisParUnAutreCours = !!appel?.matiereId && !matieres.some((m) => m.id === appel.matiereId);
  // Matière imposée : celle de l'appel déjà fait, ou la seule que l'enseignant donne ici.
  const matiereFixee = appel?.matiere ? { id: appel.matiereId!, ...appel.matiere } : creneau ? creneau.enseignement.matiere : matieres.length === 1 ? matieres[0] : null;
  const marque = new Map(appel?.absences.map((a) => [a.eleveId, a.type]));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/enseignant/appel" className="link-muted text-sm">← {t("appel.retourClasses")}</Link>
        <h1 className="page-title mt-1">
          {t("appel.feuille")} · {isoler(classe.nom)}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {formaterDate(langue, date)} · <span dir="ltr">{creneau ? formaterPlage(creneau) : formaterHeure(heure)}</span>
        </p>
      </div>

      {/* Avec un emploi du temps, on arrive ici depuis un créneau : pas de choix libre de la date et de l'heure. */}
      {edt.length > 0 && (
        <Link href="/enseignant/emploi-du-temps" className="btn-secondary w-fit animate-fade-in-up">{t("appel.versEdt")}</Link>
      )}
      {/* Choix du créneau : formulaire GET, la page se recharge sur la date et l'heure voulues. */}
      <form method="get" className={`card flex-wrap items-end gap-3 p-4 animate-fade-in-up ${edt.length > 0 ? "hidden" : "flex"}`}>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("date")}</span>
          <input type="date" name="date" required defaultValue={dateIso(date)} max={dateIso(jour)} className="input" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("heure")}</span>
          <select name="heure" defaultValue={heure} className="input" dir="ltr">
            {HEURES_DE_COURS.map((h) => (
              <option key={h} value={h}>{formaterHeure(h)}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn-secondary">{t("appel.afficher")}</button>
      </form>

      {blocage ? (
        <div role="alert" className="card animate-fade-in-up flex flex-col gap-2 p-6">
          <p className="font-heading text-lg font-bold text-ink-primary">{t(`appel.blocage.${blocage}.titre`)}</p>
          <p className="text-sm text-ink-secondary">{t(`appel.blocage.${blocage}.texte`)}</p>
          {appel && <p className="text-sm text-ink-secondary">{t("appel.resume", { absents: appel.absences.filter((a) => a.type === "ABSENCE").length, retards: appel.absences.filter((a) => a.type === "RETARD").length })}</p>}
        </div>
      ) : erreurDate ? (
        <p role="alert" className="card animate-fade-in-up p-6 text-sm text-ink-secondary">
          {t(`erreurs.${erreurDate}`, { jours: JOURS_DE_CORRECTION })}
        </p>
      ) : prisParUnAutreCours ? (
        <p role="alert" className="card animate-fade-in-up p-6 text-sm text-ink-secondary">
          {t("appel.creneauPris", { matiere: appel?.matiere ? nomLocalise(langue, appel.matiere) : "" })}
        </p>
      ) : eleves.length === 0 ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-muted">{t("appel.aucunEleve")}</p>
      ) : (
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <p className="mb-4 text-sm text-ink-secondary">{t(appel?.matiereId ? "appel.dejaFait" : appel ? "appel.signale" : "appel.nouveau")}</p>
          {/* La clé change avec le créneau : les boutons repartent de ce qui est enregistré. */}
          <FormulaireAction key={`${dateIso(date)}-${heure}`} action={enregistrerAppelAction} className="flex flex-col gap-4">
            <fieldset disabled={acces.isDemo} className="contents">
              <input type="hidden" name="classeId" value={classe.id} />
              <input type="hidden" name="date" value={dateIso(date)} />
              <input type="hidden" name="heure" value={heure} />

              {matiereFixee ? (
                <>
                  <input type="hidden" name="matiereId" value={matiereFixee.id} />
                  <p className="text-sm text-ink-secondary">
                    {t("matiere")} : <strong className="text-ink-primary">{nomLocalise(langue, matiereFixee)}</strong>
                  </p>
                </>
              ) : (
                <label className="flex flex-col gap-1 sm:max-w-xs">
                  <span className="field-label">{t("matiere")}</span>
                  <select name="matiereId" required className="input">
                    {matieres.map((m) => (
                      <option key={m.id} value={m.id}>{nomLocalise(langue, m)}</option>
                    ))}
                  </select>
                </label>
              )}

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
                            <input
                              type="radio"
                              name={`eleve-${e.id}`}
                              value={c.valeur}
                              defaultChecked={actuel === c.valeur}
                              className="peer sr-only"
                            />
                            <span
                              className={`inline-flex rounded-lg border border-space-border px-3 py-1.5 text-sm text-ink-secondary transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-neon-cyan/40 ${c.couleur}`}
                            >
                              {t(c.cle)}
                            </span>
                          </label>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className="btn-primary">{t("appel.enregistrer")}</button>
                <span className="text-xs text-ink-muted">{t("appel.tousPresents")}</span>
              </div>
            </fieldset>
          </FormulaireAction>
        </section>
      )}
    </div>
  );
}
