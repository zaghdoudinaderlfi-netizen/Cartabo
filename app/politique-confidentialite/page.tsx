import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageLegale } from "@/components/page-legale";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.confidentialite");
  return { title: `${t("titre")} — Cartabo` };
}

export default function PolitiqueConfidentialitePage() {
  return (
    <PageLegale
      page="confidentialite"
      sections={["roles", "donnees", "finalites", "acces", "hebergement", "conservation", "securite", "mineurs", "droits", "cookies"]}
    />
  );
}
