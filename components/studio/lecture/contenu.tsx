"use client";

import type { ReactNode } from "react";
import { COMPOSANTS } from "@/lib/studio/blocs/composants";
import { FournisseurMedias, type Medias } from "@/lib/studio/blocs/medias-contexte";
import type { ContenuCours, BlocCours } from "@/lib/studio/types";

/**
 * Le contenu d'un cours tel que le lit l'élève (ou l'enseignant qui corrige) :
 * chaque bloc par l'affichage de son outil. `onReponse` absent : lecture seule.
 * `apres(bloc)` : ce qui s'affiche sous un bloc (fichiers déposés, points…).
 */
export function ContenuLecture({ contenu, langue, medias, outils, reponses, onReponse, corrige, graine, tiersTemps, apres, visibles }: {
  contenu: ContenuCours;
  langue: "fr" | "ar";
  medias: Record<string, string>;
  /** Dépôt et lecture des fichiers de la copie. */
  outils?: Omit<Medias, "adresse">;
  reponses: Record<string, unknown>;
  onReponse?: (blocId: string, reponse: unknown) => void;
  corrige: boolean;
  graine?: string;
  tiersTemps?: boolean;
  apres?: (bloc: BlocCours) => ReactNode;
  /** Blocs à montrer (consignes découpées) ; tous par défaut. */
  visibles?: Set<string>;
}) {
  return (
    <FournisseurMedias value={{ ...outils, adresse: (chemin) => medias[chemin] ?? null }}>
      {contenu.map((b) => {
        const C = COMPOSANTS[b.type];
        if (!C || (visibles && !visibles.has(b.id))) return null;
        return (
          <div key={b.id} id={`bloc-${b.id}`} data-bloc={b.id} className="bloc-lecture flex scroll-mt-28 flex-col gap-2">
            <C.Viewer props={b.props} langue={langue} blocId={b.id} graine={graine} tiersTemps={tiersTemps} reponse={reponses[b.id]} onReponse={onReponse ? (r: unknown) => onReponse(b.id, r) : undefined} corrige={corrige} />
            {apres?.(b)}
          </div>
        );
      })}
    </FournisseurMedias>
  );
}
