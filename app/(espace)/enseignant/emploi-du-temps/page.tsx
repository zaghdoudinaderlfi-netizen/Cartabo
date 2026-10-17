import { getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { EdtEnseignant } from "@/components/edt/edt-enseignant";

// Emploi du temps de l'enseignant, en grand. Le même tableau, réduit, est sur son accueil.
export default async function EmploiDuTempsEnseignantPage({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const t = await getTranslations("edt");

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("enseignant.intro")}</p>
      </div>
      <EdtEnseignant acces={acces} semaine={(await searchParams).semaine} />
    </div>
  );
}
