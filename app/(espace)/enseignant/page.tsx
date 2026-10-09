import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function EnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const t = await getTranslations("absences");

  return (
    <AccueilEspace acces={acces}>
      <section className="card flex flex-wrap items-center gap-3 p-6 animate-fade-in-up">
        <p className="min-w-0 flex-1 text-sm text-ink-secondary">{t("appel.intro")}</p>
        <Link href="/enseignant/appel" className="btn-primary">{t("appel.faire")}</Link>
      </section>
    </AccueilEspace>
  );
}
