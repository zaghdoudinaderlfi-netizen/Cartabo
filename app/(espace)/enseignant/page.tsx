import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { TableauEnseignant } from "@/components/tableau/tableau-enseignant";

export default async function EnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");

  return (
    <AccueilEspace acces={acces} large>
      <TableauEnseignant acces={acces} />
    </AccueilEspace>
  );
}
