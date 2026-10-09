import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { listerEtablissementsPlateforme } from "@/lib/plateforme";
import { EtatAbonnement } from "@/components/plateforme/abonnement";

export default async function EtablissementsPage() {
  const acces = await exigerRole("SUPER_ADMIN");

  const [t, ta, tt, langue, etablissements] = await Promise.all([
    getTranslations("admin"),
    getTranslations("plateforme.abonnement"),
    getTranslations("types"),
    getLocale(),
    listerEtablissementsPlateforme(acces.id),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3 animate-fade-in-up">
        <div>
          <h1 className="page-title">{t("titre")}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
        </div>
        <Link href="/plateforme/etablissements/nouveau" className="btn-primary">{t("nouveau")}</Link>
      </div>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{t("liste", { n: etablissements.length })}</h2>
        {etablissements.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("aucun")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {etablissements.map((e) => (
              <li key={e.id} className="py-3">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink-primary">
                  <Link href={`/plateforme/etablissements/${e.id}`} className="hover:text-neon-cyan">{nomLocalise(langue, e)}</Link>
                  {e.estDemo ? <span className="text-xs font-bold text-neon-cyan">{t("demo")}</span> : <EtatAbonnement etat={e.etat} />}
                </p>
                <p className="text-sm text-ink-secondary">
                  {tt(e.type)} · {e.ville} · {t("creeLe", { date: formaterDate(langue, e.createdAt) })}
                </p>
                <p className="text-xs text-ink-muted">
                  {ta(`formules.${e.formule}`)}
                  {e.abonnementFinLe && ` · ${ta("jusquAu", { date: formaterDate(langue, e.abonnementFinLe) })}`}
                  {" · "}
                  {ta("elevesActifs", { n: e._count.utilisateurs })}
                  {e.nbElevesPrevu ? ` / ${e.nbElevesPrevu}` : ""} · {t("nbClasses", { n: e._count.classes })}
                </p>
                <p className="mt-1 text-sm text-ink-secondary">
                  {t("direction")}{" "}
                  {e.utilisateurs.length === 0
                    ? t("aucuneDirection")
                    : e.utilisateurs.map((u) => (
                        <span key={u.id} className="me-2 inline-block">
                          {formaterNomComplet(u)} <span dir="ltr">({u.email})</span>
                          {u.statut === "SUSPENDU" && ` — ${t("suspendu")}`}
                        </span>
                      ))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
