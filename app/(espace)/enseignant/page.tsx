import { exigerRole } from "@/lib/acces";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { TableauEnseignant } from "@/components/tableau/tableau-enseignant";

export default async function EnseignantPage({ searchParams }: { searchParams: Promise<{ matiere?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const { matiere } = await searchParams;

  return (
    <AccueilEspace acces={acces} large>
      <TableauEnseignant acces={acces} matiereChoisie={matiere} />
    </AccueilEspace>
  );
}
