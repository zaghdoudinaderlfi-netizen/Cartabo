import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { lireCahierDeLEleve } from "@/lib/cahier";
import { CahierDeTextes } from "@/components/cahier/cahier-de-textes";

export default async function CahierElevePage() {
  const acces = await exigerRole("ELEVE");
  // L'élève ne lit que le cahier de sa classe : son identifiant vient de la session.
  const [t, cahier] = await Promise.all([getTranslations("cahier"), lireCahierDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("eleve.intro")}</p>
      </div>
      {cahier ? (
        <CahierDeTextes seances={cahier.seances} travaux={cahier.travaux} lecteur="eleve" />
      ) : (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-secondary">{t("eleve.sansClasse")}</p>
      )}
    </div>
  );
}
