import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { statistiquesParEtablissement } from "@/lib/plateforme";
import { EtatAbonnement } from "@/components/plateforme/abonnement";

function Chiffre({ valeur, libelle, detail }: { valeur: string | number; libelle: string; detail?: string }) {
  return (
    <div className="flex flex-col">
      <dt className="order-2 text-xs text-ink-secondary">{libelle}</dt>
      <dd className="order-1 font-heading text-xl font-bold text-ink-primary">
        {valeur}
        {detail && <span className="ms-1.5 text-xs font-normal text-ink-muted">{detail}</span>}
      </dd>
    </div>
  );
}

// Qui utilise Cartabo, école par école : comptes, connexions, saisies récentes.
export default async function StatistiquesPage() {
  const acces = await exigerRole("SUPER_ADMIN");
  const [t, ta, langue, stats] = await Promise.all([
    getTranslations("plateforme.stats"),
    getTranslations("plateforme.abonnement"),
    getLocale(),
    statistiquesParEtablissement(acces.id),
  ]);
  const { totaux } = stats;
  const resume = [
    { cle: "eleves", valeur: totaux.eleves },
    { cle: "enseignants", valeur: totaux.enseignants },
    { cle: "parents", valeur: totaux.parents },
    { cle: "connectesRecemment", valeur: totaux.connectesRecemment },
    { cle: "tauxActivation", valeur: `${totaux.tauxActivation} %` },
    { cle: "saisies", valeur: totaux.saisies },
  ] as const;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {resume.map((c) => (
          <div key={c.cle} className="card flex flex-col gap-1 p-4">
            <span className="font-heading text-3xl font-bold text-ink-primary" dir="ltr">{c.valeur}</span>
            <span className="text-xs text-ink-secondary">{t(`totaux.${c.cle}`)}</span>
          </div>
        ))}
      </section>

      {stats.etablissements.length === 0 && <p className="card p-6 text-sm text-ink-muted">{t("aucun")}</p>}

      {stats.etablissements.map((e) => (
        <section key={e.id} className="card animate-fade-in-up flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="section-title">{nomLocalise(langue, e)}</h2>
            <EtatAbonnement etat={e.etat} />
            <span className="text-sm text-ink-secondary">{e.ville} · {ta(`formules.${e.formule}`)}</span>
            <Link href={`/plateforme/etablissements/${e.id}`} className="ms-auto text-sm font-bold text-vert hover:underline">{t("fiche")}</Link>
          </div>
          {e.comptes > 0 && e.connectesRecemment === 0 && (
            <p className="w-fit rounded-full bg-attention-fond px-3 py-1 text-xs font-bold text-attention-texte">{t("inactif")}</p>
          )}

          <div>
            <h3 className="eyebrow mb-2">{t("comptes")}</h3>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
              <Chiffre valeur={e.eleves} libelle={t("eleves")} detail={e.nbElevesPrevu ? t("elevesPrevus", { n: e.eleves, prevu: e.nbElevesPrevu }) : undefined} />
              <Chiffre valeur={e.enseignants} libelle={t("enseignants")} />
              <Chiffre valeur={e.parents} libelle={t("parents")} />
              <Chiffre valeur={e.personnel} libelle={t("personnel")} />
              <Chiffre valeur={e.classes} libelle={t("classes")} />
            </dl>
          </div>

          <div>
            <h3 className="eyebrow mb-2">{t("usage")}</h3>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Chiffre valeur={`${e.tauxActivation} %`} libelle={t("activation")} detail={t("activationDetail", { n: e.dejaConnectes, total: e.comptes })} />
                <span className="h-1.5 overflow-hidden rounded-full bg-sauge" aria-hidden>
                  <span className="block h-full rounded-full bg-vert" style={{ width: `${e.tauxActivation}%` }} />
                </span>
              </div>
              <Chiffre valeur={e.connectesRecemment} libelle={t("recents")} />
              <Chiffre valeur={e.derniereConnexionLe ? formaterDate(langue, e.derniereConnexionLe) : t("jamais")} libelle={t("derniere")} />
            </dl>
          </div>

          <div>
            <h3 className="eyebrow mb-2">{t("activite")}</h3>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Chiffre valeur={e.appels} libelle={t("appels")} />
              <Chiffre valeur={e.seances} libelle={t("seances")} />
              <Chiffre valeur={e.notes} libelle={t("notes")} />
              <Chiffre valeur={e.absences} libelle={t("absences")} />
            </dl>
          </div>
        </section>
      ))}
    </div>
  );
}
