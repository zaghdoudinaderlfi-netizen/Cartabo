import { getTranslations } from "next-intl/server";
import { Chargement } from "@/components/ui/chargement";

// Affiché dans la page, menu en place, pendant qu'un écran de l'espace se prépare.
export default async function Loading() {
  const t = await getTranslations("commun");
  return <Chargement libelle={t("chargement")} />;
}
