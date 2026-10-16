import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { listerAbsencesDeLEleve, listerRemarquesDeLEleve } from "@/lib/absences";
import { ListeAbsences } from "@/components/absences/liste-absences";
import { ListeRemarques } from "@/components/absences/liste-remarques";

export default async function AbsencesElevePage() {
  const acces = await exigerRole("ELEVE");
  // L'élève ne lit que ses propres absences et remarques : son identifiant vient de la session.
  const etablissementId = etablissementDe(acces);
  const [t, lignes, remarques] = await Promise.all([
    getTranslations("absences"),
    listerAbsencesDeLEleve(etablissementId, acces.id),
    listerRemarquesDeLEleve(etablissementId, acces.id),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("eleve.intro")}</p>
      </div>
      <ListeAbsences lignes={lignes} />
      <ListeRemarques lignes={remarques} />
    </div>
  );
}
