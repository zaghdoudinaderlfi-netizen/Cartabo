import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function DirectionPage() {
  const acces = await exigerRole("DIRECTION");

  return <AccueilEspace acces={acces} />;
}
