import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function ParentPage() {
  const acces = await exigerRole("PARENT");

  return <AccueilEspace acces={acces} />;
}
