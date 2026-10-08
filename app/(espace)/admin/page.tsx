import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";

export default async function AdminPage() {
  const acces = await exigerRole("SUPER_ADMIN");

  return <AccueilEspace acces={acces} />;
}
