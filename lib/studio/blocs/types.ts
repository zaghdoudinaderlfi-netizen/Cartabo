// Contrat d'un outil (bloc) du studio. Chaque outil vit dans son dossier
// lib/studio/blocs/<nom>/ avec toujours les mêmes fichiers (voir
// docs/studio/AJOUTER-UN-OUTIL.md) :
//   meta.ts    nom (clé de traduction), icône, catégorie, matières, activé par défaut
//   schema.ts  validation Zod de ses réglages (props) et valeur de départ
//   Editor.tsx édition par l'enseignant (composant client)
//   Viewer.tsx affichage pour l'élève et l'aperçu
//   grade.ts   correction automatique (facultatif)
import type { LucideIcon } from "lucide-react";
import type { z } from "zod";

export type CategorieBloc = "essentiels" | "matiere";

export type MetaBloc = {
  /** Nom technique, celui du dossier : minuscules, chiffres, tirets. */
  type: string;
  /** Version du format de ses réglages : à augmenter quand il change. */
  version: number;
  /** Clé de traduction : studio.blocs.<cle>.nom et .description. */
  cle: string;
  icone: LucideIcon;
  /** « essentiels » : onglet commun ; « matiere » : onglet « Ma matière ». */
  categorie: CategorieBloc;
  /** Codes des matières qui le proposent (« SNT », « NSI »…), ou toutes. */
  matieres: "toutes" | readonly string[];
  /** Proposé tant que la direction ne l'a pas désactivé. */
  actifParDefaut: boolean;
};

/** Une réponse d'élève et ce que vaut la correction automatique. */
export type Correction = { points: number; sur: number };

export type DefinitionBloc<P = Record<string, unknown>> = {
  meta: MetaBloc;
  schema: z.ZodType<P>;
  /** Réglages d'un bloc tout juste ajouté. */
  defaut: () => P;
  /** Correction automatique d'une réponse, si l'outil en a une. */
  grade?: (props: P, reponse: unknown) => Correction | null;
};

/** Ce que reçoit l'éditeur d'un bloc dans le studio. */
export type EditorProps<P> = {
  props: P;
  onChange: (props: P) => void;
  /** Langue du contenu du cours : sens d'écriture et textes d'exemple. */
  langue: "fr" | "ar";
  /** L'enseignant a tapé « / » dans un bloc vide : le studio ouvre le menu d'insertion. */
  onSlash?: () => void;
  autoFocus?: boolean;
};

/** Ce que reçoit l'affichage d'un bloc (élève, aperçu). */
export type ViewerProps<P> = { props: P; langue: "fr" | "ar" };
