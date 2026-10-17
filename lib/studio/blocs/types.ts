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
/** Famille de l'outil dans la palette du studio. */
export const FAMILLES = ["contenu", "questions", "documents", "programmation", "classe"] as const;
export type FamilleBloc = (typeof FAMILLES)[number];

export type MetaBloc = {
  /** Nom technique, celui du dossier : minuscules, chiffres, tirets. */
  type: string;
  /** Version du format de ses réglages : à augmenter quand il change. */
  version: number;
  /** Clé de traduction : studio.blocs.<cle>.nom et .description. */
  cle: string;
  icone: LucideIcon;
  /** Rangement dans la palette : contenu, questions, documents, programmation, en classe. */
  famille: FamilleBloc;
  /** « essentiels » : pour toutes les matières ; « matiere » : outil de spécialité. */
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
  /** Forme d'une réponse d'élève, si l'outil en attend une. */
  schemaReponse?: z.ZodType;
  /** Correction automatique d'une réponse (déjà validée par schemaReponse), si l'outil en a une. */
  grade?: (props: P, reponse: unknown) => Correction | null;
  /** Ce qui manque pour publier (clé studio.blocs.<cle>.problemes.<raison>), ou null. */
  verifier?: (props: P) => string | null;
  /** Réglages montrés à l'élève avant correction : sans les bonnes réponses. */
  masquer?: (props: P) => P;
  /** Fichiers du stockage utilisés par le bloc (images, vidéos envoyées). */
  medias?: (props: P) => string[];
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

/**
 * Ce que reçoit l'affichage d'un bloc (élève, aperçu). Un outil à réponse lit
 * `reponse` et la change par `onReponse` ; sans `onReponse`, il s'affiche en
 * lecture seule. `corrige` : montrer la correction (props alors complets, avec
 * les bonnes réponses). `onVerifier` : bouton « Vérifier » (aperçu) ;
 * `onRecommencer` : bouton « Réessayer » après correction.
 */
export type ViewerProps<P, R = unknown> = {
  props: P;
  langue: "fr" | "ar";
  /** Identifiant du bloc : identifiants de champs, mélange stable des choix. */
  blocId: string;
  /** Graine du mélange des choix (l'élève, en phase 4), pour un ordre stable. */
  graine?: string;
  /** L'élève a l'aménagement « temps majoré » (minuteur : un tiers de temps en plus). */
  tiersTemps?: boolean;
  reponse?: R;
  onReponse?: (reponse: R) => void;
  corrige?: boolean;
  onVerifier?: () => void;
  onRecommencer?: () => void;
};
