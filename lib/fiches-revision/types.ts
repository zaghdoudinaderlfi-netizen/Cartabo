import type { Matiere, Niveau } from "@prisma/client";

export type BlocFiche = {
  titre: string;
  /** Émoji repère de la notion (aide visuelle à la mémorisation). */
  emoji: string;
  /** Puces ; `code` entre backticks en police mono, **gras** surligné. */
  points: string[];
  code?: string;
  tableau?: { entetes: string[]; lignes: string[][] };
  /** Moyen mnémotechnique / astuce pour retenir. */
  memo?: string;
  /** Piège / erreur fréquente à retenir. */
  attention?: string;
};

export type Flashcard = { question: string; reponse: string };

export type FicheChapitre = {
  slug: string;
  matiere: Matiere;
  numero: number;
  titre: string;
  accroche: string;
  motsCles: string[];
  blocs: BlocFiche[];
  aRetenir: string[];
  flashcards: Flashcard[];
};

export type MatiereFiches = {
  matiere: Matiere;
  niveau: Niveau;
  label: string;
  classe: string;
};
