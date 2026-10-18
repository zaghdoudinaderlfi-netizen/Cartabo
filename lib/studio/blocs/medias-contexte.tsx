"use client";

// Fichiers des blocs (images, vidéos) côté navigateur. Le studio, puis le
// lecteur de l'élève, fournissent ce contexte : les outils y lisent l'adresse
// d'un fichier et, dans le studio seulement, y envoient un nouveau fichier.
import { createContext, useContext } from "react";
import type { SorteMedia } from "../medias";

export type ResultatEnvoi = { ok: true; chemin: string } | { ok: false; erreur: string };

export type Medias = {
  /** Adresse de lecture signée d'un fichier, ou null (fichier introuvable, ou encore inconnu). */
  adresse: (chemin: string) => string | null;
  /** Envoi d'un fichier (studio seulement). */
  envoyer?: (fichier: File, sorte: SorteMedia) => Promise<ResultatEnvoi>;
  /** Copie de l'élève : dépôt d'un fichier dans un bloc ; rend la clé d'erreur (studio.blocs.depot.refus.*), ou null. */
  deposer?: (blocId: string, fichier: File) => Promise<string | null>;
  /** Copie de l'élève : retrait d'un fichier déposé. */
  retirer?: (blocId: string, fichierId: string) => Promise<void>;
  /** Adresse de lecture d'un fichier déposé (élève, enseignant qui corrige). */
  adresseFichier?: (fichierId: string) => string | null;
  /** Adresse d'une page de la bibliothèque officielle, dans le contexte de ce cours ou de ce devoir. */
  pageBibliotheque?: (page: string, langue: "fr" | "ar") => string;
  /** Adresse d'une page HTML d'enseignant avec les outils de Cartabo (bloc « Page HTML »), même contexte. */
  pageEnseignant?: (blocId: string, langue: "fr" | "ar") => string;
  /** Copie de l'élève : dépôt depuis une page de la bibliothèque (enregistre la réponse du bloc, puis rend la copie, en groupe si demandé). */
  /** Copie de l'élève : tuteur IA d'une page outillée (sans question : questions restantes). */
  tuteur?: (blocId: string, langue: "fr" | "ar", demande: { question: string; enonce: string; code: string } | null) => Promise<{ status: number; corps: { reponse?: string; restantes?: number; erreur?: string } }>;
  rendrePage?: (blocId: string, reponse: unknown, coequipiers: string[]) => Promise<{ ok: true; ignores: string[] } | { ok: false; erreur: string }>;
};

const ContexteMedias = createContext<Medias>({ adresse: () => null });

export const FournisseurMedias = ContexteMedias.Provider;

export function useMedias(): Medias {
  return useContext(ContexteMedias);
}
