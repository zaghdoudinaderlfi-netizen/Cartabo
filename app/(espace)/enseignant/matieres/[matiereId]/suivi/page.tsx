import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { lireSuiviDeLaClasse } from "@/lib/suivi-classe";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";

/** Une case du tableau : « faits / attendus », en couleur selon la part faite. */
function Case({ faits, total, detail }: { faits: number; total: number; detail?: string | null }) {
  if (total === 0) return <span className="text-ink-muted">—</span>;
  const part = faits / total;
  const couleur = part >= 1 ? "text-emerald-700 dark:text-emerald-300" : part >= 0.5 ? "text-amber-700 dark:text-amber-300" : "text-red-700 dark:text-red-300";
  return (
    <span className="flex flex-col">
      <span className={`font-bold tabular-nums ${couleur}`} dir="ltr">
        {faits} / {total}
      </span>
      {detail && <span className="whitespace-nowrap text-xs text-ink-muted">{detail}</span>}
    </span>
  );
}

/**
 * Suivi d'une classe dans une matière : pour chaque élève, les leçons ouvertes, les quiz faits et
 * leur moyenne, les documents interactifs rendus, les dépôts dans le casier et
 * la présence aux cours en direct. Hors formule, ou pour une matière que
 * l'enseignant n'enseigne pas : introuvable.
 */
export default async function SuiviClassePage({ params, searchParams }: { params: Promise<{ matiereId: string }>; searchParams: Promise<{ classe?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, { classe: classeDemandee }, t, langue] = await Promise.all([params, searchParams, getTranslations("tableau.suiviClasse"), getLocale()]);
  const donnees = await lireSuiviDeLaClasse(etablissementDe(acces), acces.id, matiereId, classeDemandee);
  if (!donnees) notFound();
  const { matiere, classes, classe, totaux, eleves } = donnees;
  const aRelancer = eleves.filter((e) => e.suivi.aRelancer).length;
  const base = `${adresseMatiere(matiere.id)}/suivi`;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={adresseMatiere(matiere.id)} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {nomLocalise(langue, matiere)}
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      {classes.length > 1 && (
        <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("classes")}>
          {classes.map((c) => (
            <Link key={c.id} href={`${base}?classe=${c.id}`} aria-current={c.id === classe.id ? "page" : undefined} className={c.id === classe.id ? "btn-primary" : "btn-secondary"}>
              {isoler(c.nom)}
            </Link>
          ))}
        </nav>
      )}

      <dl className="grid grid-cols-3 gap-3 animate-fade-in-up sm:grid-cols-6">
        {([
          ["eleves", eleves.length],
          ["lecons", totaux.lecons],
          ["quiz", totaux.quiz],
          ["fiches", totaux.fiches],
          ["casiers", totaux.casiers],
          ["directs", totaux.directs],
        ] as const).map(([cle, n]) => (
          <div key={cle} className="card p-3 text-center sm:p-4">
            <dd className="font-heading text-2xl font-extrabold text-ink-primary sm:text-3xl">{n}</dd>
            <dt className="mt-1 text-xs text-ink-secondary">{t(`totaux.${cle}`)}</dt>
          </div>
        ))}
      </dl>

      <section className="card animate-fade-in-up p-0 [animation-delay:60ms]">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-space-border p-5">
          <h2 className="section-title">{isoler(classe.nom)}</h2>
          <p className="text-sm font-semibold text-ink-secondary">{t("aRelancer", { n: aRelancer })}</p>
        </div>
        {eleves.length === 0 ? (
          <p className="p-5 text-sm text-ink-muted">{t("aucunEleve")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-sm">
              <thead>
                <tr className="text-start text-xs uppercase tracking-wider text-ink-secondary">
                  <th scope="col" className="p-3 ps-5 text-start font-semibold">{t("colonnes.eleve")}</th>
                  <th scope="col" className="p-3 text-start font-semibold">{t("colonnes.lecons")}</th>
                  <th scope="col" className="p-3 text-start font-semibold">{t("colonnes.quiz")}</th>
                  <th scope="col" className="p-3 text-start font-semibold">{t("colonnes.fiches")}</th>
                  <th scope="col" className="p-3 text-start font-semibold">{t("colonnes.casier")}</th>
                  <th scope="col" className="p-3 pe-5 text-start font-semibold">{t("colonnes.direct")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-space-border">
                {eleves.map((e) => (
                  <tr key={e.id} className={e.suivi.aRelancer ? "bg-red-500/5" : undefined}>
                    <th scope="row" className="p-3 ps-5 text-start font-semibold text-ink-primary">
                      <span className="flex flex-wrap items-center gap-2">
                        {nomCompletLocalise(langue, e)}
                        {e.suivi.aRelancer && <span className="rounded-full border border-red-500/40 bg-red-500/10 px-2 py-0.5 text-xs font-semibold text-red-700 dark:text-red-300">{t("relancer")}</span>}
                      </span>
                    </th>
                    <td className="p-3">
                      <Case faits={e.suivi.lecons.lues} total={e.suivi.lecons.total} />
                    </td>
                    <td className="p-3">
                      <Case faits={e.suivi.quiz.faits} total={e.suivi.quiz.total} detail={e.suivi.quiz.moyenne !== null ? t("moyenne", { n: e.suivi.quiz.moyenne }) : null} />
                    </td>
                    <td className="p-3">
                      <Case faits={e.suivi.fiches.rendues} total={e.suivi.fiches.total} />
                    </td>
                    <td className="p-3">
                      <Case faits={e.suivi.casier.deposes} total={e.suivi.casier.total} detail={e.suivi.casier.enRetard ? t("enRetard", { n: e.suivi.casier.enRetard }) : null} />
                    </td>
                    <td className="p-3 pe-5">
                      <Case faits={e.suivi.direct.presents} total={e.suivi.direct.total} detail={e.questionsDirect ? t("questionsDirect", { n: e.questionsDirect.justes, total: e.questionsDirect.total }) : null} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-ink-muted">{t("legende")}</p>
    </div>
  );
}
