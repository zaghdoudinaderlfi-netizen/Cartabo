import { etablissementDe, exigerRole } from "@/lib/acces";
import { AccesStudio } from "@/components/studio/acces-studio";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { TableauEnseignant } from "@/components/tableau/tableau-enseignant";
import { AlerteAppels } from "@/components/edt/alerte-appels";
import { EdtEnseignant } from "@/components/edt/edt-enseignant";

export default async function EnseignantPage({ searchParams }: { searchParams: Promise<{ matiere?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const { matiere } = await searchParams;

  return (
    <AccueilEspace acces={acces} large>
      <AlerteAppels acces={acces} />
      <AccesStudio etablissementId={etablissementDe(acces)} compact />
      <EdtEnseignant acces={acces} accueil />
      <TableauEnseignant acces={acces} matiereChoisie={matiere} />
    </AccueilEspace>
  );
}
