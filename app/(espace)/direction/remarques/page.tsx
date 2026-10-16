import { exigerRole } from "@/lib/acces";
import { SuiviRemarques, type RechercheRemarques } from "@/components/absences/suivi-remarques";

export default async function RemarquesDirectionPage({ searchParams }: { searchParams: Promise<RechercheRemarques> }) {
  const acces = await exigerRole("DIRECTION");

  return <SuiviRemarques acces={acces} recherche={await searchParams} />;
}
