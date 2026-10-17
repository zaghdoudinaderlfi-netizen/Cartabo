"use client";

// Composants des outils (éditeur, affichage, réglages), par type. Inscrire ici
// chaque outil ajouté au registre (registre.ts).
import type { ComponentType } from "react";
import type { EditorProps, ViewerProps } from "./types";
import * as titre from "./titre/Editor";
import { Viewer as ViewerTitre } from "./titre/Viewer";
import { Editor as EditorTexte } from "./texte/Editor";
import { Viewer as ViewerTexte } from "./texte/Viewer";
import { Editor as EditorSeparateur } from "./separateur/Editor";
import { Viewer as ViewerSeparateur } from "./separateur/Viewer";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ComposantsBloc = {
  Editor: ComponentType<EditorProps<any>>;
  Viewer: ComponentType<ViewerProps<any>>;
  /** Réglages du panneau de droite, si l'outil en a. */
  Reglages?: ComponentType<EditorProps<any>>;
};
/* eslint-enable @typescript-eslint/no-explicit-any */

export const COMPOSANTS: Record<string, ComposantsBloc> = {
  titre: { Editor: titre.Editor, Viewer: ViewerTitre, Reglages: titre.Reglages },
  texte: { Editor: EditorTexte, Viewer: ViewerTexte },
  separateur: { Editor: EditorSeparateur, Viewer: ViewerSeparateur },
};
