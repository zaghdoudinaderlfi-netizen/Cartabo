import { getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { MesClasses } from "@/components/espace/mes-classes";

export default async function CahierEnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const t = await getTranslations("cahier");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("enseignant.intro")}</p>
      </div>
      <MesClasses acces={acces} base="/enseignant/cahier" libelle={t("enseignant.ouvrir")} />
    </div>
  );
}
