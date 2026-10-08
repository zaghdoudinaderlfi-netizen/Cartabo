import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function ElevePage() {
  const acces = await exigerRole("ELEVE");

  return <AccueilEspace acces={acces} />;
}
