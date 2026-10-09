import { exigerRole } from "@/lib/acces";
import { SuiviAbsences, type RechercheSuivi } from "@/components/absences/suivi-absences";

export default async function AbsencesVieScolairePage({ searchParams }: { searchParams: Promise<RechercheSuivi> }) {
  const acces = await exigerRole("VIE_SCOLAIRE");

  return <SuiviAbsences acces={acces} recherche={await searchParams} />;
}
