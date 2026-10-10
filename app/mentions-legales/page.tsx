import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PageLegale } from "@/components/page-legale";
import { creditsDesAffiches } from "@/lib/affiches";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal.mentions");
  return { title: `${t("titre")} — Cartabo` };
}

export default async function MentionsLegalesPage() {
  const t = await getTranslations("legal.mentions.credits");
  return (
    <PageLegale page="mentions" sections={["editeur", "publication", "hebergement", "propriete", "donnees", "contact"]}>
      {/* Les licences CC BY et CC BY-SA demandent de citer l'auteur : c'est fait ici, pas sur les affiches. */}
      <section className="flex flex-col gap-2">
        <h2 className="font-heading text-lg font-semibold text-ink-primary">{t("titre")}</h2>
        <p className="text-sm leading-relaxed text-ink-secondary">{t("intro")}</p>
        <ul className="list-disc ps-5 text-sm leading-relaxed text-ink-secondary" dir="ltr">
          {creditsDesAffiches().map((credit) => (
            <li key={credit}>{credit}</li>
          ))}
        </ul>
      </section>
    </PageLegale>
  );
}
