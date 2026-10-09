import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { listerClassesDuSuivi } from "@/lib/absences";
import { lireCahierDeLaClasse } from "@/lib/cahier";
import { CahierDeTextes } from "@/components/cahier/cahier-de-textes";

export default async function CahierDirectionPage({ searchParams }: { searchParams: Promise<{ classe?: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, classes, { classe: classeDemandee }] = await Promise.all([
    getTranslations("cahier"),
    listerClassesDuSuivi(etablissementId),
    searchParams,
  ]);

  // La classe vient de l'adresse : on ne retient qu'une classe de cet établissement.
  const classe = classes.find((c) => c.id === classeDemandee) ?? classes[0];
  const cahier = classe ? await lireCahierDeLaClasse(etablissementId, classe.id) : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("direction.intro")}</p>
      </div>

      {!classe || !cahier ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-secondary">{t("direction.aucuneClasse")}</p>
      ) : (
        <>
          <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("direction.classes")}>
            {classes.map((c) => (
              <Link
                key={c.id}
                href={`/direction/cahier?classe=${c.id}`}
                aria-current={c.id === classe.id ? "page" : undefined}
                className={c.id === classe.id ? "btn-primary" : "btn-secondary"}
              >
                {isoler(c.nom)}
              </Link>
            ))}
          </nav>
          <CahierDeTextes seances={cahier.seances} travaux={cahier.travaux} />
        </>
      )}
    </div>
  );
}
