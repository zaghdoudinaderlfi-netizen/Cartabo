import type { Niveau } from "@prisma/client";
import type { FicheChapitre, MatiereFiches } from "./types";
import { FICHES_NSI } from "./nsi";
import { FICHES_SNT } from "./snt";
import { FICHES_TECHNO } from "./techno";

export type { BlocFiche, FicheChapitre, Flashcard, MatiereFiches } from "./types";

// Une matière par niveau (pas de champ matière sur Classe, voir app-shell).
export const MATIERES_FICHES: MatiereFiches[] = [
  { matiere: "TECHNOLOGIE", niveau: "TROISIEME", label: "Technologie", classe: "3ème" },
  { matiere: "SNT", niveau: "SECONDE", label: "SNT", classe: "Seconde" },
  { matiere: "NSI", niveau: "PREMIERE", label: "NSI", classe: "Première" },
];

const TOUTES: FicheChapitre[] = [...FICHES_TECHNO, ...FICHES_SNT, ...FICHES_NSI].sort(
  (a, b) => a.numero - b.numero
);

export function fichesDeMatiere(matiere: FicheChapitre["matiere"]): FicheChapitre[] {
  return TOUTES.filter((f) => f.matiere === matiere);
}

export function matierePourNiveau(niveau: Niveau | null | undefined): MatiereFiches | undefined {
  return MATIERES_FICHES.find((m) => m.niveau === niveau);
}

export function infosMatiere(matiere: FicheChapitre["matiere"]): MatiereFiches {
  return MATIERES_FICHES.find((m) => m.matiere === matiere)!;
}

export function trouverFiche(slug: string): FicheChapitre | undefined {
  return TOUTES.find((f) => f.slug === slug);
}
