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
import { appelsDuJour, edtDeLEnseignant, estSansCours, regleDAppel } from "@/lib/edt";
import { formaterPlage, jourDeLaSemaine, teinteDe } from "@/lib/edt-regles";
import { dateIso, parserDate } from "@/lib/structure-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { TableauAppel } from "@/components/absences/tableau-appel";
import { enFeuille } from "@/components/absences/feuille";
import { enregistrerAppelAction } from "../../../absences-actions";

// Classes écrites en entier : Tailwind ne garde que celles qu'il lit dans le code.
const TEINTES: Record<ReturnType<typeof teinteDe>, string> = {
  cahier: "bg-mod-cahier-fond border-mod-cahier",
  notes: "bg-mod-notes-fond border-mod-notes",
  cours: "bg-mod-cours-fond border-mod-cours",
  absences: "bg-mod-absences-fond border-mod-absences",
  messages: "bg-mod-messages-fond border-mod-messages",
  reglages: "bg-mod-reglages-fond border-mod-reglages",
  quiz: "bg-mod-quiz-fond border-mod-quiz",
  liens: "bg-mod-liens-fond border-mod-liens",
};
const TONS = { fait: "bg-succes-fond text-succes-texte", aFaire: "bg-attention-fond text-attention-texte", nonFait: "bg-erreur-fond text-erreur-texte", aVenir: "bg-white/70 text-ink-secondary" } as const;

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
  const [edt, journee, te] = await Promise.all([edtDeLEnseignant(etablissementId, acces.id), appelsDuJour(etablissementId, date, { enseignantId: acces.id }), getTranslations("edt")]);
  const creneau = edt.find((c) => c.jour === jourDeLaSemaine(date) && c.heure === heure && c.enseignement.classe.id === classe.id);
  // Un jour férié ou de vacances bloque l'appel, avec ou sans emploi du temps.
  const blocage = (await estSansCours(etablissementId, date)) ? ("jourSansCours" as const) : edt.length === 0 ? null : !creneau ? ("horsEmploiDuTemps" as const) : await regleDAppel(etablissementId, acces.id, { classeId: classe.id, matiereId: creneau.enseignement.matiere.id, date, heure });

  const erreurDate = validerDateAppel(date, classe.anneeScolaire, jour);
  // Créneau déjà pris par un cours que cet enseignant ne donne pas à cette classe.
  const prisParUnAutreCours = !!appel?.matiereId && !matieres.some((m) => m.id === appel.matiereId);
  // Matière imposée : celle de l'appel déjà fait, ou la seule que l'enseignant donne ici.
  const matiereFixee = appel?.matiere ? { id: appel.matiereId!, ...appel.matiere } : creneau ? creneau.enseignement.matiere : matieres.length === 1 ? matieres[0] : null;

  return (
    <div className={`mx-auto flex flex-col gap-6 max-w-6xl`}>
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

      <div className={journee.length > 0 ? "grid items-start gap-4 lg:grid-cols-[13rem_minmax(0,1fr)]" : "contents"}>
      {/* La journée de l'enseignant : ses cours de ce jour-là, celui de la feuille mis en avant, et où en est chaque appel. */}
      {journee.length > 0 && (
        <nav aria-label={t("appel.journee")} className="card animate-fade-in-up p-3">
          <p className="mb-2 text-center text-xs font-bold uppercase tracking-wide text-ink-secondary">{formaterDate(langue, date)}</p>
          <ol className="flex gap-px border border-space-border bg-space-border max-lg:overflow-x-auto lg:flex-col">
            {journee.map((c) => {
              const ici = c.id === creneau?.id;
              return (
                <li key={c.id} className="min-w-[9rem] flex-1 bg-space-surface lg:min-w-0">
                  <Link href={`/enseignant/appel/${c.enseignement.classe.id}?date=${dateIso(date)}&heure=${c.heure}`} aria-current={ici ? "page" : undefined} className={`flex flex-col items-center gap-0.5 border-s-4 px-2 py-2 text-center hover:brightness-95 ${TEINTES[teinteDe(c.enseignement.matiere.id)]} ${ici ? "outline outline-2 -outline-offset-2 outline-vert" : ""}`}>
                    <span className="text-[11px] font-semibold text-ink-secondary" dir="ltr">{formaterPlage(c)}</span>
                    <span className="max-w-full truncate font-heading text-sm font-bold text-ink-primary" dir="auto">{nomLocalise(langue, c.enseignement.matiere)}</span>
                    <span className="max-w-full truncate text-xs text-ink-primary/80">{isoler(c.enseignement.classe.nom)}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${TONS[c.suivi]}`}>{te(`appel.${c.suivi}`)}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
      <div className="flex min-w-0 flex-col gap-6">
      {blocage ? (
        <div role="alert" className="card animate-fade-in-up flex flex-col gap-2 p-6" style={blocage === "jourSansCours" ? { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 7px, rgb(var(--space-border)) 7px 8px)" } : undefined}>
          {blocage === "jourSansCours" && <p className="font-heading text-3xl font-extrabold uppercase tracking-wider text-ink-muted">{t("appel.blocage.jourSansCours.mot")}</p>}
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
        <section className="card animate-fade-in-up p-4 [animation-delay:60ms] sm:p-6">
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

              <TableauAppel {...enFeuille(langue, date, eleves, appel)} />

              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className="btn-primary">{t("appel.enregistrer")}</button>
                <span className="text-xs text-ink-muted">{t("appel.tousPresents")}</span>
              </div>
            </fieldset>
          </FormulaireAction>
        </section>
      )}
      </div>
      </div>
    </div>
  );
}
