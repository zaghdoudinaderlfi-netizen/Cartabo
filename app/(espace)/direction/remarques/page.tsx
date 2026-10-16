import { exigerRole, etablissementDe } from "@/lib/acces";
import { remarquesNotifieesDe } from "@/lib/absences";
import { SuiviRemarques, type RechercheRemarques } from "@/components/absences/suivi-remarques";

export default async function RemarquesDirectionPage({ searchParams }: { searchParams: Promise<RechercheRemarques> }) {
  const acces = await exigerRole("DIRECTION");
  const [recherche, notifiees] = await Promise.all([searchParams, remarquesNotifieesDe(etablissementDe(acces))]);

  return <SuiviRemarques acces={acces} recherche={recherche} notifiees={notifiees} />;
}
