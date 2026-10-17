"use client";

// Composants des outils (éditeur, affichage, réglages), par type. Inscrire ici
// chaque outil ajouté au registre (registre.ts).
import type { ComponentType } from "react";
import type { EditorProps, ViewerProps } from "./types";
import * as titre from "./titre/Editor";
import { Viewer as ViewerTitre } from "./titre/Viewer";
import { Editor as EditorTexte } from "./texte/Editor";
import { Viewer as ViewerTexte } from "./texte/Viewer";
import * as encadre from "./encadre/Editor";
import { Viewer as ViewerEncadre } from "./encadre/Viewer";
import * as image from "./image/Editor";
import { Viewer as ViewerImage } from "./image/Viewer";
import { Editor as EditorVideo } from "./video/Editor";
import { Viewer as ViewerVideo } from "./video/Viewer";
import * as qcm from "./qcm/Editor";
import { Viewer as ViewerQcm } from "./qcm/Viewer";
import * as trous from "./trous/Editor";
import { Viewer as ViewerTrous } from "./trous/Viewer";
import * as vraiFaux from "./vrai-faux/Editor";
import { Viewer as ViewerVraiFaux } from "./vrai-faux/Viewer";
import { Editor as EditorAssociation } from "./association/Editor";
import { Viewer as ViewerAssociation } from "./association/Viewer";
import { Editor as EditorOrdre } from "./ordre/Editor";
import { Viewer as ViewerOrdre } from "./ordre/Viewer";
import { Editor as EditorImageLegendee } from "./image-legendee/Editor";
import { Viewer as ViewerImageLegendee } from "./image-legendee/Viewer";
import * as python from "./python/Editor";
import { Viewer as ViewerPython } from "./python/Viewer";
import * as html from "./html/Editor";
import { Viewer as ViewerHtml } from "./html/Viewer";
import { Editor as EditorMinuteur } from "./minuteur/Editor";
import { Viewer as ViewerMinuteur } from "./minuteur/Viewer";
import * as reponseLibre from "./reponse-libre/Editor";
import { Viewer as ViewerReponseLibre } from "./reponse-libre/Viewer";
import * as depot from "./depot/Editor";
import { Viewer as ViewerDepot } from "./depot/Viewer";
import * as documentACompleter from "./document/Editor";
import { Viewer as ViewerDocument } from "./document/Viewer";
import * as lien from "./lien/Editor";
import * as bibliotheque from "./bibliotheque/Editor";
import { Viewer as ViewerBibliotheque } from "./bibliotheque/Viewer";
import { Viewer as ViewerLien } from "./lien/Viewer";
import { Editor as EditorSeparateur } from "./separateur/Editor";
import { Viewer as ViewerSeparateur } from "./separateur/Viewer";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ComposantsBloc = {
  Editor: ComponentType<EditorProps<any>>;
  Viewer: ComponentType<ViewerProps<any, any>>;
  /** Réglages du panneau de droite, si l'outil en a. */
  Reglages?: ComponentType<EditorProps<any>>;
};
/* eslint-enable @typescript-eslint/no-explicit-any */

export const COMPOSANTS: Record<string, ComposantsBloc> = {
  titre: { Editor: titre.Editor, Viewer: ViewerTitre, Reglages: titre.Reglages },
  texte: { Editor: EditorTexte, Viewer: ViewerTexte },
  encadre: { Editor: encadre.Editor, Viewer: ViewerEncadre, Reglages: encadre.Reglages },
  image: { Editor: image.Editor, Viewer: ViewerImage, Reglages: image.Reglages },
  video: { Editor: EditorVideo, Viewer: ViewerVideo },
  qcm: { Editor: qcm.Editor, Viewer: ViewerQcm, Reglages: qcm.Reglages },
  trous: { Editor: trous.Editor, Viewer: ViewerTrous, Reglages: trous.Reglages },
  "vrai-faux": { Editor: vraiFaux.Editor, Viewer: ViewerVraiFaux, Reglages: vraiFaux.Reglages },
  association: { Editor: EditorAssociation, Viewer: ViewerAssociation },
  ordre: { Editor: EditorOrdre, Viewer: ViewerOrdre },
  "image-legendee": { Editor: EditorImageLegendee, Viewer: ViewerImageLegendee },
  python: { Editor: python.Editor, Viewer: ViewerPython, Reglages: python.Reglages },
  html: { Editor: html.Editor, Viewer: ViewerHtml, Reglages: html.Reglages },
  minuteur: { Editor: EditorMinuteur, Viewer: ViewerMinuteur },
  "reponse-libre": { Editor: reponseLibre.Editor, Viewer: ViewerReponseLibre, Reglages: reponseLibre.Reglages },
  depot: { Editor: depot.Editor, Viewer: ViewerDepot, Reglages: depot.Reglages },
  document: { Editor: documentACompleter.Editor, Viewer: ViewerDocument, Reglages: documentACompleter.Reglages },
  lien: { Editor: lien.Editor, Viewer: ViewerLien, Reglages: lien.Reglages },
  bibliotheque: { Editor: bibliotheque.Editor, Viewer: ViewerBibliotheque, Reglages: bibliotheque.Reglages },
  separateur: { Editor: EditorSeparateur, Viewer: ViewerSeparateur },
};
