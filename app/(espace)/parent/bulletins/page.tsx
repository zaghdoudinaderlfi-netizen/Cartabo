import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { listerEnfants } from "@/lib/absences";
import { lireBulletinDeLEnfant, listerBulletinsPubliesDeLEnfant } from "@/lib/bulletins";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { Bulletin } from "@/components/bulletins/bulletin";

export default async function BulletinsParentPage({ searchParams }: { searchParams: Promise<{ enfant?: string; periode?: string }> }) {
  const acces = await exigerRole("PARENT");
  const etablissementId = etablissementDe(acces);

  const [t, ta, langue, enfants, demande] = await Promise.all([
    getTranslations("bulletins"),
    getTranslations("absences.parent"),
    getLocale(),
    listerEnfants(etablissementId, acces.id),
    searchParams,
  ]);

  // L'enfant vient de l'adresse : on ne retient qu'un élève lié à ce parent.
  const enfant = enfants.find((e) => e.id === demande.enfant) ?? enfants[0];
  const publies = enfant ? await listerBulletinsPubliesDeLEnfant(etablissementId, acces.id, enfant.id) : [];
  const periode = publies.find((p) => p.id === demande.periode) ?? publies[0];
  const donnees = enfant && periode ? await lireBulletinDeLEnfant(etablissementId, acces.id, enfant.id, periode.id) : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up print:hidden">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("parent.intro")}</p>
      </div>

      {!enfant ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-secondary">{ta("aucunEnfant")}</p>
      ) : (
        <>
          <nav className="flex flex-wrap gap-2 animate-fade-in-up print:hidden" aria-label={ta("enfants")}>
            {enfants.map((e) => (
              <Link key={e.id} href={`/parent/bulletins?enfant=${e.id}`} aria-current={e.id === enfant.id ? "page" : undefined} className={e.id === enfant.id ? "btn-primary" : "btn-secondary"}>
                {nomCompletLocalise(langue, e)}
                {e.classe && <span className="opacity-70">{isoler(e.classe.nom)}</span>}
              </Link>
            ))}
          </nav>
          {!periode || !donnees ? (
            <p className="card animate-fade-in-up p-6 text-sm text-ink-muted">{t("eleve.aucun")}</p>
          ) : (
            <>
              <nav className="flex flex-wrap gap-2 animate-fade-in-up print:hidden" aria-label={t("trimestres.titre")}>
                {publies.map((p) => (
                  <Link key={p.id} href={`/parent/bulletins?enfant=${enfant.id}&periode=${p.id}`} aria-current={p.id === periode.id ? "page" : undefined} className={p.id === periode.id ? "btn-primary" : "btn-secondary"}>
                    {nomLocalise(langue, p)}
                  </Link>
                ))}
              </nav>
              <Bulletin donnees={donnees} />
            </>
          )}
        </>
      )}
    </div>
  );
}
