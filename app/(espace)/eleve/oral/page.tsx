import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { orauxDeLEleve } from "@/lib/oral";
import { Oraux } from "@/components/oral/oraux";

export default async function OralElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, oraux] = await Promise.all([getTranslations("oral"), orauxDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("eleve.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("eleve.intro")}</p>
        <p className="mt-1 text-xs text-ink-muted">{t("horsMoyenne")}</p>
      </div>
      <Oraux oraux={oraux} />
    </div>
  );
}
