import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function VieScolairePage() {
  const acces = await exigerRole("VIE_SCOLAIRE");

  return <AccueilEspace acces={acces} />;
}
