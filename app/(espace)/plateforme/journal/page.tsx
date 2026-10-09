import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { listerJournal } from "@/lib/plateforme";
import { LignesJournal } from "@/components/plateforme/journal";

export default async function JournalPage() {
  const acces = await exigerRole("SUPER_ADMIN");
  const [t, langue, lignes] = await Promise.all([getTranslations("plateforme.journal"), getLocale(), listerJournal(acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <section className="card animate-fade-in-up p-6">
        <LignesJournal lignes={lignes} langue={langue} avecEtablissement />
      </section>
    </div>
  );
}
