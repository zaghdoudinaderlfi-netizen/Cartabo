"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Square, Volume2 } from "lucide-react";
import { COMPOSANTS } from "@/lib/studio/blocs/composants";
import { FournisseurMedias, type Medias } from "@/lib/studio/blocs/medias-contexte";
import type { ContenuCours, BlocCours } from "@/lib/studio/types";
import { adresseDePage, adresseDePageEnseignant } from "@/lib/cours-html/catalogue-regles";
import { arreterLecture, parler, syntheseDisponible, texteALire, type ResultatLecture } from "@/lib/studio/voix";

/** Blocs qui ont un bouton « Écouter » : les textes et les questions (un titre se lit avec la barre d'aménagements). */
const BLOCS_A_LIRE = new Set(["texte", "encadre", "qcm", "trous", "vrai-faux", "association", "ordre", "image-legendee", "reponse-libre", "depot", "document"]);

/**
 * Le contenu d'un cours tel que le lit l'élève (ou l'enseignant qui corrige) :
 * chaque bloc par l'affichage de son outil. `onReponse` absent : lecture seule.
 * `apres(bloc)` : ce qui s'affiche sous un bloc (fichiers déposés, points…).
 */
export function ContenuLecture({ contenu, langue, medias, outils, reponses, onReponse, corrige, graine, tiersTemps, apres, visibles, contextePage }: {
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
  /** Pages de la bibliothèque : servies dans le contexte de ce devoir ou de ce cours. */
  contextePage?: { devoir: string } | { cours: string };
}) {
  const t = useTranslations("studio.amenagements");
  const [enLecture, setEnLecture] = useState<string | null>(null);
  const [message, setMessage] = useState<{ bloc: string; cle: Exclude<ResultatLecture, "lu"> } | null>(null);
  const [synthese, setSynthese] = useState(false);
  const blocs = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    setSynthese(syntheseDisponible());
    return arreterLecture;
  }, []);

  async function ecouter(id: string) {
    setMessage(null);
    if (enLecture === id) {
      arreterLecture();
      return setEnLecture(null);
    }
    const el = blocs.current.get(id);
    if (!el) return;
    setEnLecture(id);
    const resultat = await parler(texteALire(el), langue, () => setEnLecture((l) => (l === id ? null : l)));
    if (resultat !== "lu") {
      setEnLecture(null);
      setMessage({ bloc: id, cle: resultat });
    }
  }

  const libelles = { rien: "blocVide", sansVoixFr: "aucuneVoixFr", sansVoixAr: "aucuneVoixAr" } as const;

  return (
    <FournisseurMedias value={{ ...outils, adresse: (chemin) => medias[chemin] ?? null, ...(contextePage ? { pageBibliotheque: (page: string, l: "fr" | "ar") => adresseDePage(page, l, contextePage), pageEnseignant: (bloc: string, l: "fr" | "ar") => adresseDePageEnseignant(bloc, l, contextePage) } : {}) }}>
      {contenu.map((b) => {
        const C = COMPOSANTS[b.type];
        if (!C || (visibles && !visibles.has(b.id))) return null;
        const lisible = synthese && BLOCS_A_LIRE.has(b.type);
        const actif = enLecture === b.id;
        return (
          <div key={b.id} id={`bloc-${b.id}`} data-bloc={b.id} className={`bloc-lecture relative flex scroll-mt-28 flex-col gap-2 ${lisible ? "md:pe-12" : ""}`}>
            {lisible && (
              <button type="button" data-pas-lire onClick={() => ecouter(b.id)} aria-pressed={actif} aria-label={t(actif ? "arreter" : "ecouter")} title={t(actif ? "arreter" : "ecouter")} className={`order-last flex h-11 w-11 items-center justify-center self-end rounded-full border md:absolute md:end-0 md:top-0 md:order-none ${actif ? "border-vert bg-vert text-craie" : "border-space-border bg-space-surface text-vert hover:bg-sauge"}`}>
                {actif ? <Square className="h-4 w-4" aria-hidden /> : <Volume2 className="h-5 w-5" aria-hidden />}
              </button>
            )}
            {message?.bloc === b.id && (
              <p role="status" className="text-sm text-ink-secondary">
                {t(libelles[message.cle])}
              </p>
            )}
            <div ref={(el) => { if (el) blocs.current.set(b.id, el); else blocs.current.delete(b.id); }} className="flex flex-col gap-2">
              <C.Viewer props={b.props} langue={langue} blocId={b.id} graine={graine} tiersTemps={tiersTemps} reponse={reponses[b.id]} onReponse={onReponse ? (r: unknown) => onReponse(b.id, r) : undefined} corrige={corrige} />
            </div>
            {apres?.(b)}
          </div>
        );
      })}
    </FournisseurMedias>
  );
}
