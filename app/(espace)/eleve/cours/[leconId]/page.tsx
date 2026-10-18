import { notFound } from "next/navigation";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { leconPourLEleve, noterLecture } from "@/lib/cours";
import { LectureLecon } from "@/components/cours/lecture-lecon";
import { CalculatriceDeLaMatiere } from "@/components/espace/calculatrice-de-la-matiere";
import { cleDeMatiere, photoDeCouverture } from "@/lib/couvertures-serveur";

/** Une leçon publiée pour la classe de l'élève. Toute autre leçon : introuvable. */
export default async function LeconElevePage({ params }: { params: Promise<{ leconId: string }> }) {
  const acces = await exigerRole("ELEVE");
  const lecon = await leconPourLEleve(etablissementDe(acces), acces.id, (await params).leconId);
  if (!lecon) notFound();
  const etablissementId = etablissementDe(acces);
  // Pour le suivi de la classe ; un compte de démonstration ne laisse pas de trace.
  if (!acces.isDemo) await noterLecture(etablissementId, acces.id, lecon.id);
  return (
    <>
      <CalculatriceDeLaMatiere etablissementId={etablissementId} matiereId={lecon.chapitre.matiere.id} />
      <LectureLecon lecon={lecon} base="/eleve/cours" photo={await photoDeCouverture(etablissementId, cleDeMatiere(lecon.chapitre.matiere.id))} />
    </>
  );
}
