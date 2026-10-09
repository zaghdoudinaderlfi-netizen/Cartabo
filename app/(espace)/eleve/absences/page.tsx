import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { listerAbsencesDeLEleve } from "@/lib/absences";
import { ListeAbsences } from "@/components/absences/liste-absences";

export default async function AbsencesElevePage() {
  const acces = await exigerRole("ELEVE");
  // L'élève ne lit que ses propres absences : son identifiant vient de la session.
  const [t, lignes] = await Promise.all([getTranslations("absences"), listerAbsencesDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("eleve.intro")}</p>
      </div>
      <ListeAbsences lignes={lignes} />
    </div>
  );
}
