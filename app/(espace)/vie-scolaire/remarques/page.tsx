import { exigerRole } from "@/lib/acces";
import { SuiviRemarques, type RechercheRemarques } from "@/components/absences/suivi-remarques";

export default async function RemarquesVieScolairePage({ searchParams }: { searchParams: Promise<RechercheRemarques> }) {
  const acces = await exigerRole("VIE_SCOLAIRE");

  return <SuiviRemarques acces={acces} recherche={await searchParams} />;
}
