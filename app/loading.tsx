import { getTranslations } from "next-intl/server";
import { Chargement } from "@/components/ui/chargement";

export default async function Loading() {
  const t = await getTranslations("commun");
  return <Chargement libelle={t("chargement")} plein />;
}
