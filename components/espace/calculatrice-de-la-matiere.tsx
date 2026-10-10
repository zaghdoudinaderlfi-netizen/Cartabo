import { calculatriceDeLaMatiere } from "@/lib/amenagements";

/**
 * Repère invisible posé dans la page d'un contenu (quiz, document, leçon) dont
 * la matière autorise la calculatrice : le bouton « Outils d'aide » la propose
 * alors à l'élève (components/espace/outils-accessibilite.tsx). La page a déjà
 * vérifié que l'élève a le droit de voir ce contenu.
 */
export async function CalculatriceDeLaMatiere({ etablissementId, matiereId }: { etablissementId: string; matiereId: string }) {
  if (!(await calculatriceDeLaMatiere(etablissementId, matiereId))) return null;
  return <span hidden data-calculatrice="" />;
}
