import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { listerAbsencesDeLEnfant, listerEnfants, listerRemarquesDeLEnfant } from "@/lib/absences";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { ListeAbsences } from "@/components/absences/liste-absences";
import { ListeRemarques } from "@/components/absences/liste-remarques";

export default async function AbsencesParentPage({ searchParams }: { searchParams: Promise<{ enfant?: string }> }) {
  const acces = await exigerRole("PARENT");
  const etablissementId = etablissementDe(acces);

  const [t, langue, enfants, { enfant: enfantDemande }] = await Promise.all([
    getTranslations("absences"),
    getLocale(),
    listerEnfants(etablissementId, acces.id),
    searchParams,
  ]);

  // L'enfant vient de l'adresse : on ne retient qu'un élève lié à ce parent.
  const enfant = enfants.find((e) => e.id === enfantDemande) ?? enfants[0];
  const [lignes, remarques] = enfant
    ? await Promise.all([listerAbsencesDeLEnfant(etablissementId, acces.id, enfant.id), listerRemarquesDeLEnfant(etablissementId, acces.id, enfant.id)])
    : [null, null];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("parent.intro")}</p>
      </div>

      {!enfant || !lignes || !remarques ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-secondary">{t("parent.aucunEnfant")}</p>
      ) : (
        <>
          <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("parent.enfants")}>
            {enfants.map((e) => (
              <Link
                key={e.id}
                href={`/parent/absences?enfant=${e.id}`}
                aria-current={e.id === enfant.id ? "page" : undefined}
                className={e.id === enfant.id ? "btn-primary" : "btn-secondary"}
              >
                {nomCompletLocalise(langue, e)}
                {e.classe && <span className="opacity-70">{isoler(e.classe.nom)}</span>}
              </Link>
            ))}
          </nav>
          <ListeAbsences lignes={lignes} />
          <ListeRemarques lignes={remarques} />
        </>
      )}
    </div>
  );
}
