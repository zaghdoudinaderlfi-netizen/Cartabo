import { BookOpen, Lightbulb, ListOrdered, TriangleAlert, type LucideIcon } from "lucide-react";
import type { SorteEncadre } from "./schema";

/** Couleurs et icône de chaque sorte d'encadré. */
export const STYLE: Record<SorteEncadre, { cadre: string; titre: string; icone: LucideIcon }> = {
  definition: { cadre: "border-info-texte/30 border-s-info-texte bg-info-fond", titre: "text-info-texte", icone: BookOpen },
  retenir: { cadre: "border-succes-texte/30 border-s-succes-texte bg-succes-fond", titre: "text-succes-texte", icone: Lightbulb },
  methode: { cadre: "border-vert/30 border-s-vert bg-sauge/60", titre: "text-vert", icone: ListOrdered },
  attention: { cadre: "border-attention-texte/30 border-s-attention-texte bg-attention-fond", titre: "text-attention-texte", icone: TriangleAlert },
};
