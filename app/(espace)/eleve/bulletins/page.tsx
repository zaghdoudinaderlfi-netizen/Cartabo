import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { lireBulletinDeLEleve, listerBulletinsPublies } from "@/lib/bulletins";
import { Bulletin } from "@/components/bulletins/bulletin";

export default async function BulletinsElevePage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const acces = await exigerRole("ELEVE");
  const etablissementId = etablissementDe(acces);

  // L'élève ne lit que son propre bulletin : son identifiant vient de la session.
  const [t, langue, publies, { periode: periodeDemandee }] = await Promise.all([
    getTranslations("bulletins"),
    getLocale(),
    listerBulletinsPublies(etablissementId, acces.id),
    searchParams,
  ]);
  const periode = publies.find((p) => p.id === periodeDemandee) ?? publies[0];
  const donnees = periode ? await lireBulletinDeLEleve(etablissementId, acces.id, periode.id) : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up print:hidden">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("eleve.intro")}</p>
      </div>

      {!periode || !donnees ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-muted">{t("eleve.aucun")}</p>
      ) : (
        <>
          <nav className="flex flex-wrap gap-2 animate-fade-in-up print:hidden" aria-label={t("trimestres.titre")}>
            {publies.map((p) => (
              <Link key={p.id} href={`/eleve/bulletins?periode=${p.id}`} aria-current={p.id === periode.id ? "page" : undefined} className={p.id === periode.id ? "btn-primary" : "btn-secondary"}>
                {nomLocalise(langue, p)}
              </Link>
            ))}
          </nav>
          <Bulletin donnees={donnees} />
        </>
      )}
    </div>
  );
}
