import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { ressourcesDeLEleve } from "@/lib/ressources";
import { ListeRessources } from "@/components/ressources/liste-ressources";

export default async function RessourcesElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, ressources] = await Promise.all([getTranslations("ressources"), ressourcesDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titreEleve")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("introEleve")}</p>
      </div>
      <ListeRessources ressources={ressources} />
      <p className="text-xs text-ink-muted">{t("externe")}</p>
    </div>
  );
}
