import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { ClasseADistance } from "@/components/tableau/classe-a-distance";

export default async function ParentPage() {
  const acces = await exigerRole("PARENT");

  return (
    <AccueilEspace acces={acces}>
      <ClasseADistance acces={acces} />
    </AccueilEspace>
  );
}
