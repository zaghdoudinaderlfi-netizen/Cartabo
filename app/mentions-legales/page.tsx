import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageLegale } from "@/components/page-legale";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.mentions");
  return { title: `${t("titre")} — Cartabo` };
}

export default function MentionsLegalesPage() {
  return <PageLegale page="mentions" sections={["editeur", "publication", "hebergement", "propriete", "donnees", "contact"]} />;
}
