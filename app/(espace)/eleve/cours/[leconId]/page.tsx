import { notFound } from "next/navigation";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { leconPourLEleve } from "@/lib/cours";
import { LectureLecon } from "@/components/cours/lecture-lecon";
import { CalculatriceDeLaMatiere } from "@/components/espace/calculatrice-de-la-matiere";

/** Une leçon publiée pour la classe de l'élève. Toute autre leçon : introuvable. */
export default async function LeconElevePage({ params }: { params: Promise<{ leconId: string }> }) {
  const acces = await exigerRole("ELEVE");
  const lecon = await leconPourLEleve(etablissementDe(acces), acces.id, (await params).leconId);
  if (!lecon) notFound();
  const etablissementId = etablissementDe(acces);
  return (
    <>
      <CalculatriceDeLaMatiere etablissementId={etablissementId} matiereId={lecon.chapitre.matiere.id} />
      <LectureLecon lecon={lecon} base="/eleve/cours" />
    </>
  );
}
