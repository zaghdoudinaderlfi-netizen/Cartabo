import { notFound } from "next/navigation";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { chapitrePourUneLecon } from "@/lib/cours";
import { FormulaireLecon } from "@/components/cours/formulaire-lecon";

/** Nouvelle leçon dans un chapitre de l'enseignant (?chapitre=…). Un chapitre qui n'est pas le sien, ou d'une autre matière : introuvable. */
export default async function NouvelleLeconPage({ params, searchParams }: { params: Promise<{ matiereId: string }>; searchParams: Promise<{ chapitre?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, { chapitre: chapitreId }] = await Promise.all([params, searchParams]);
  const chapitre = chapitreId ? await chapitrePourUneLecon(etablissementDe(acces), acces.id, chapitreId) : null;
  if (!chapitre || chapitre.matiere.id !== matiereId) notFound();
  return <FormulaireLecon chapitre={chapitre} gele={acces.isDemo} />;
}
