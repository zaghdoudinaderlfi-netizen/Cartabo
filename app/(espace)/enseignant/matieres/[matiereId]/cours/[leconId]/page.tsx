import { notFound } from "next/navigation";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { leconDeLEnseignant } from "@/lib/cours";
import { FormulaireLecon } from "@/components/cours/formulaire-lecon";

/** Une leçon de l'enseignant, à relire ou à modifier. Une leçon qui n'est pas la sienne, ou d'une autre matière : introuvable. */
export default async function LeconEnseignantPage({ params }: { params: Promise<{ matiereId: string; leconId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const { matiereId, leconId } = await params;
  const lecon = await leconDeLEnseignant(etablissementDe(acces), acces.id, leconId);
  if (!lecon || lecon.chapitre.matiere.id !== matiereId) notFound();
  return <FormulaireLecon chapitre={lecon.chapitre} lecon={lecon} gele={acces.isDemo} />;
}
