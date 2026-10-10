import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { coursDeLEleve } from "@/lib/cours";
import { ListeCours } from "@/components/cours/liste-cours";

export default async function CoursElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, chapitres] = await Promise.all([getTranslations("cours.eleve"), coursDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <ListeCours chapitres={chapitres} base="/eleve/cours" />
    </div>
  );
}
