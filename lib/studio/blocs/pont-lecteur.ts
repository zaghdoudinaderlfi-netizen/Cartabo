"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { appliquerDemande, lireReponsePage } from "@/lib/cours-html/pont-regles";
import type { ReponseBibliotheque } from "./bibliotheque/schema";
import { useMedias } from "./medias-contexte";

/**
 * Côté lecteur, le relais d'une page outillée (voir lib/cours-html/pont.ts) :
 * écoute les demandes venues de CE cadre seulement, les valide, enregistre la
 * réponse du bloc (sauvegarde automatique du lecteur), dépose le fichier et
 * rend la copie. `onReponse` absent : copie rendue ou fermée, tout est refusé.
 * Renvoie la dernière réponse connue (pour le résumé de la correction).
 */
export function usePontPage(cadre: RefObject<HTMLIFrameElement | null>, blocId: string, langue: "fr" | "ar", reponse: unknown, onReponse?: (r: ReponseBibliotheque) => void): ReponseBibliotheque {
  const t = useTranslations("studio.blocs.bibliotheque");
  const { deposer, rendrePage, tuteur } = useMedias();
  // Lue par référence : plusieurs messages peuvent arriver avant le rendu suivant.
  const derniere = useRef(lireReponsePage(reponse));
  derniere.current = lireReponsePage(reponse);
  const outils = useRef({ onReponse, deposer, rendrePage, tuteur, t, langue });
  outils.current = { onReponse, deposer, rendrePage, tuteur, t, langue };

  useEffect(() => {
    const ecouter = async (e: MessageEvent) => {
      const fenetre = cadre.current?.contentWindow;
      if (!fenetre || e.source !== fenetre) return;
      const d = e.data as { type?: unknown; id?: unknown; chemin?: unknown; donnees?: unknown } | null;
      if (!d || d.type !== "cartabo-api" || typeof d.id !== "number") return;
      const { onReponse: enregistrer, deposer: envoyer, rendrePage: rendre, tuteur: demanderAuTuteur, t: tr, langue: l } = outils.current;
      const repondre = (status: number, corps: Record<string, unknown>) => fenetre.postMessage({ type: "cartabo-api-reponse", id: d.id, status, corps }, "*");
      const effet = appliquerDemande(derniere.current, { chemin: d.chemin, donnees: d.donnees }, !!enregistrer);
      if (effet.type === "refus") return repondre(effet.status, { error: tr(`pont.${effet.raison}`) });
      if (effet.type === "tuteur") {
        if (!demanderAuTuteur) return repondre(404, { error: tr("tuteur.indisponible") });
        const r = await demanderAuTuteur(blocId, l, effet.demande).catch(() => ({ status: 503, corps: { erreur: "indisponible" } as { reponse?: string; restantes?: number; erreur?: string } }));
        const erreur = r.corps.erreur;
        return repondre(r.status, { ...(r.corps.reponse ? { reponse: r.corps.reponse } : {}), ...(r.corps.restantes !== undefined ? { restantes: r.corps.restantes } : {}), ...(erreur ? { error: tr(`tuteur.${erreur === "limite" || erreur === "vide" || erreur === "longue" ? erreur : "indisponible"}`) } : {}) });
      }
      enregistrer!(effet.reponse);
      derniere.current = effet.reponse;
      if (effet.type === "enregistrer") return repondre(200, { ok: true });
      // Dépôt du compte rendu : le fichier part directement vers le stockage, puis la copie est rendue.
      if (effet.fichier) {
        if (!envoyer) return repondre(403, { error: tr("pont.ferme") });
        const fichier = effet.fichier instanceof File ? effet.fichier : new File([effet.fichier], effet.nomFichier);
        const refus = await envoyer(blocId, fichier);
        if (refus) return repondre(400, { error: tr(`pont.fichier.${refus === "format" || refus === "taille" || refus === "nombre" ? refus : "echec"}`) });
      }
      if (!rendre) return repondre(403, { error: tr("pont.ferme") });
      const r = await rendre(blocId, effet.reponse, effet.coequipiers);
      if (!r.ok) return repondre(400, { error: tr(r.erreur === "classe" ? "pont.groupe" : r.erreur === "dejaRendu" ? "pont.dejaRendu" : r.erreur === "ferme" ? "pont.ferme" : "pont.echec") });
      repondre(200, { ok: true, ignores: r.ignores });
    };
    window.addEventListener("message", ecouter);
    return () => window.removeEventListener("message", ecouter);
  }, [blocId, cadre]);

  return derniere.current;
}
