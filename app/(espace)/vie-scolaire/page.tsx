import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { compterAbsencesAJustifier } from "@/lib/absences";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function VieScolairePage() {
  const acces = await exigerRole("VIE_SCOLAIRE");
  const [t, aJustifier] = await Promise.all([getTranslations("absences"), compterAbsencesAJustifier(etablissementDe(acces))]);

  return (
    <AccueilEspace acces={acces}>
      <section className="card flex flex-wrap items-center gap-3 p-6 animate-fade-in-up">
        <p className="min-w-0 flex-1 font-semibold text-ink-primary">{t("suivi.aJustifier", { n: aJustifier })}</p>
        <Link href="/vie-scolaire/absences?statut=NON_JUSTIFIEE&type=ABSENCE" className="btn-primary">{t("suivi.voir")}</Link>
      </section>
    </AccueilEspace>
  );
}
