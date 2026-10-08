import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function EnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");

  return <AccueilEspace acces={acces} />;
}
