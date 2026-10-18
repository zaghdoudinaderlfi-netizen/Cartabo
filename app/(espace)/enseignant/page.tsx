import { getLocale, getTranslations } from "next-intl/server";
import { etablissementDe, exigerRole } from "@/lib/acces";
import { prisma } from "@/lib/prisma";
import { cleDeMatiere, photoDeCouverture, resumeEnseignant } from "@/lib/couvertures-serveur";
import { detailEnseignant } from "@/lib/couvertures-texte";
import { AccesStudio } from "@/components/studio/acces-studio";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { TableauEnseignant } from "@/components/tableau/tableau-enseignant";
import { AlerteAppels } from "@/components/edt/alerte-appels";
import { EdtEnseignant } from "@/components/edt/edt-enseignant";

export default async function EnseignantPage({ searchParams }: { searchParams: Promise<{ matiere?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const { matiere } = await searchParams;
  const etablissementId = etablissementDe(acces);

  // Couverture : la matière de l'onglet ouvert, sinon la première matière enseignée cette année.
  const enseignees = await prisma.matiere.findMany({
    where: { etablissementId, enseignements: { some: { enseignantId: acces.id, classe: { etablissementId, anneeScolaire: { courante: true } } } } },
    orderBy: { nom: "asc" },
    select: { id: true, code: true },
  });
  const choisie = enseignees.find((m) => m.id === matiere) ?? enseignees[0] ?? null;
  const [resume, photo, t, langue] = await Promise.all([
    resumeEnseignant(etablissementId, acces.id, choisie?.id ?? null),
    choisie ? photoDeCouverture(etablissementId, cleDeMatiere(choisie.id)) : null,
    getTranslations("commun.couverture"),
    getLocale(),
  ]);

  return (
    <AccueilEspace acces={acces} large couverture={{ matiere: choisie?.code, photo, detail: detailEnseignant(resume, t, langue) }}>
      <AlerteAppels acces={acces} />
      <AccesStudio etablissementId={etablissementId} compact />
      <EdtEnseignant acces={acces} accueil />
      <TableauEnseignant acces={acces} matiereChoisie={matiere} />
    </AccueilEspace>
  );
}
