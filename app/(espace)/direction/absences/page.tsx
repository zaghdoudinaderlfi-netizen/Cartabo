import { exigerRole } from "@/lib/acces";
import { SuiviAbsences, type RechercheSuivi } from "@/components/absences/suivi-absences";

export default async function AbsencesDirectionPage({ searchParams }: { searchParams: Promise<RechercheSuivi> }) {
  const acces = await exigerRole("DIRECTION");

  return <SuiviAbsences acces={acces} recherche={await searchParams} />;
}
