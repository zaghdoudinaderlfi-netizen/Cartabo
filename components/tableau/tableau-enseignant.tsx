import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { BookOpenCheck, CalendarClock, Check, GraduationCap, NotebookPen, Video, type LucideIcon } from "lucide-react";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { formaterHeure, heureDeCoursCourante } from "@/lib/absences-regles";
import { tableauDeBordEnseignant } from "@/lib/tableau-de-bord";
import { LONGUEUR_MAX_LIEN } from "@/lib/tableau-de-bord-regles";
import { listerRappels } from "@/lib/pense-bete";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { reglerLienVisioAction } from "@/app/(espace)/enseignant/visio-actions";

const ISO = (date: Date) => date.toISOString().slice(0, 10);

function Bloc({ titre, icone: Icone, pastille, className = "", children }: { titre: string; icone: LucideIcon; pastille: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`card animate-fade-in-up p-5 ${className}`}>
      <h2 className="section-title mb-4 flex items-center gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${pastille}`}>
          <Icone className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        </span>
        {titre}
      </h2>
      {children}
    </section>
  );
}

/**
 * Tableau de bord de l'enseignant : ce qu'il a devant lui aujourd'hui, d'après
 * ses appels, son cahier de textes et ses notes (Cartabo n'a pas d'emploi du
 * temps). La page appelle sa garde de rôle AVANT de rendre ce composant.
 */
export async function TableauEnseignant({ acces }: { acces: Acces }) {
  const [t, langue, donnees, rappels] = await Promise.all([
    getTranslations("tableau"),
    getLocale(),
    tableauDeBordEnseignant(etablissementDe(acces), acces.id),
    listerRappels(acces.id),
  ]);
  const { cours, cahiersACompleter, notesASaisir, travaux, jour, classeADistance } = donnees;
  const creneau = `date=${ISO(jour)}&heure=${heureDeCoursCourante()}`;

  return (
    <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
      <Bloc titre={t("cours.titre")} icone={GraduationCap} pastille="bg-mod-notes-fond text-mod-notes" className="lg:col-span-2">
        <p className="-mt-2 mb-3 text-sm text-ink-secondary">{formaterDate(langue, jour)}</p>
        {cours.length === 0 ? (
          <p className="text-sm text-ink-secondary">{t("cours.aucune")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {cours.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="font-bold text-ink-primary">
                    {isoler(c.classe.nom)} <span className="font-normal text-ink-secondary">· {nomLocalise(langue, c.matiere)}</span>
                  </p>
                  <p className="text-xs text-ink-muted">{t("cours.eleves", { n: c.classe._count.eleves })}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {c.appelFait ? (
                    <span className="badge-succes h-8 gap-1 px-2"><Check className="h-4 w-4" aria-hidden />{t("cours.appelFait")}</span>
                  ) : (
                    <Link href={`/enseignant/appel/${c.classe.id}?${creneau}`} className="btn-primary">{t("cours.appel")}</Link>
                  )}
                  {c.cahierFait ? (
                    <span className="badge-succes h-8 gap-1 px-2"><Check className="h-4 w-4" aria-hidden />{t("cours.cahierFait")}</span>
                  ) : (
                    <Link href={`/enseignant/cahier/${c.classe.id}`} className="btn-secondary">{t("cours.cahier")}</Link>
                  )}
                  <Link href={`/enseignant/notes/${c.classe.id}`} className="btn-secondary">{t("cours.notes")}</Link>
                  {c.lienVisio && (
                    <a href={c.lienVisio} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                      <Video className="h-4 w-4" aria-hidden />
                      {t("cours.salle")}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Bloc>

      <PenseBete rappels={rappels} />

      <Bloc titre={t("cahiers.titre")} icone={NotebookPen} pastille="bg-mod-cahier-fond text-mod-cahier">
        {cahiersACompleter.length === 0 ? (
          <p className="text-sm text-ink-secondary">{t("cahiers.vide")}</p>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-space-border">
              {cahiersACompleter.map((a) => (
                <li key={`${a.classeId}-${a.matiereId}-${ISO(a.date)}`} className="flex items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink-primary">
                      {isoler(a.classe.nom)}{a.matiere && <span className="font-normal text-ink-secondary"> · {nomLocalise(langue, a.matiere)}</span>}
                    </p>
                    <p className="text-xs text-ink-muted">{formaterDate(langue, a.date)} · <span dir="ltr">{formaterHeure(a.heure)}</span></p>
                  </div>
                  <Link href={`/enseignant/cahier/${a.classe.id}`} className="btn-secondary">{t("cahiers.completer")}</Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-muted">{t("cahiers.aide")}</p>
          </>
        )}
      </Bloc>

      <Bloc titre={t("notes.titre")} icone={BookOpenCheck} pastille="bg-mod-notes-fond text-mod-notes">
        {notesASaisir.length === 0 ? (
          <p className="text-sm text-ink-secondary">{t("notes.vide")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {notesASaisir.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink-primary" dir="auto">{e.titre}</p>
                  <p className="text-xs text-ink-muted">
                    {isoler(e.classe.nom)} · {nomLocalise(langue, e.matiere)} · {t("notes.avancement", { saisies: e.saisies, attendues: e.attendues })}
                  </p>
                </div>
                <Link href={`/enseignant/notes/${e.classe.id}/${e.id}`} className="btn-secondary">{t("notes.saisir")}</Link>
              </li>
            ))}
          </ul>
        )}
      </Bloc>

      <Bloc titre={t("travaux.titre")} icone={CalendarClock} pastille="bg-mod-absences-fond text-mod-absences">
        {travaux.length === 0 ? (
          <p className="text-sm text-ink-secondary">{t("travaux.vide")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {travaux.map((x) => (
              <li key={x.id} className="py-2">
                <p className="text-xs font-bold text-ink-secondary">
                  {t("travaux.pourLe", { date: formaterDate(langue, x.pourLe) })} · {isoler(x.seance.classe.nom)} · {nomLocalise(langue, x.seance.matiere)}
                </p>
                <p className="line-clamp-2 text-sm text-ink-primary" dir="auto">{x.description}</p>
              </li>
            ))}
          </ul>
        )}
      </Bloc>

      {classeADistance && cours.length > 0 && (
        <Bloc titre={t("visio.titre")} icone={Video} pastille="bg-mod-cours-fond text-mod-cours" className="lg:col-span-3">
          <p className="-mt-2 mb-4 max-w-3xl text-sm text-ink-secondary">{t("visio.intro")}</p>
          <fieldset disabled={acces.isDemo} className="contents">
            <ul className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
              {cours.map((c) => (
                <li key={c.id}>
                  <FormulaireAction action={reglerLienVisioAction} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="enseignementId" value={c.id} />
                    <label className="flex min-w-0 flex-1 basis-56 flex-col gap-1">
                      <span className="field-label">
                        {isoler(c.classe.nom)} <span className="font-normal text-ink-secondary">· {nomLocalise(langue, c.matiere)}</span>
                        <span className="sr-only"> — {t("visio.champ")}</span>
                      </span>
                      <input name="lien" type="url" inputMode="url" maxLength={LONGUEUR_MAX_LIEN} defaultValue={c.lienVisio ?? ""} placeholder="https://" className="input" dir="ltr" />
                    </label>
                    <button type="submit" className="btn-secondary">{t("visio.enregistrer")}</button>
                  </FormulaireAction>
                </li>
              ))}
            </ul>
          </fieldset>
          <p className="mt-4 text-xs text-ink-muted">{t("visio.externe")}</p>
        </Bloc>
      )}
    </div>
  );
}
