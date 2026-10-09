import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { tableauDeBord } from "@/lib/plateforme";

export default async function PlateformePage() {
  const acces = await exigerRole("SUPER_ADMIN");
  const [t, langue, bord] = await Promise.all([getTranslations("plateforme"), getLocale(), tableauDeBord(acces.id)]);

  const chiffres = [
    { cle: "etablissements", valeur: bord.etablissements, href: "/plateforme/etablissements" },
    { cle: "elevesActifs", valeur: bord.elevesActifs, href: "/plateforme/etablissements" },
    { cle: "expirent", valeur: bord.expirent.length, href: "#expirent" },
    { cle: "demandesNouvelles", valeur: bord.demandesNouvelles, href: "/plateforme/demandes?statut=NOUVELLE" },
  ] as const;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("bord.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("bord.intro")}</p>
      </div>

      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {chiffres.map((c) => (
          <Link key={c.cle} href={c.href} className="card-interactive flex flex-col gap-1 p-4">
            <span className="font-heading text-3xl font-bold text-ink-primary">{c.valeur}</span>
            <span className="text-xs text-ink-secondary">{t(`bord.${c.cle}`)}</span>
          </Link>
        ))}
      </section>
      {bord.fermes > 0 && <p className="text-sm text-ink-muted">{t("bord.fermes", { n: bord.fermes })}</p>}

      <section id="expirent" className="card animate-fade-in-up scroll-mt-24 p-6">
        <h2 className="section-title mb-4">{t("bord.expirentTitre")}</h2>
        {bord.expirent.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("bord.aucuneExpiration")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {bord.expirent.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
                <Link href={`/plateforme/etablissements/${e.id}`} className="flex-1 font-semibold text-ink-primary hover:text-neon-cyan">
                  {nomLocalise(langue, e)}
                </Link>
                <span className="text-sm text-ink-secondary">
                  {formaterDate(langue, e.finLe)} · {t("bord.jours", { n: e.jours })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
