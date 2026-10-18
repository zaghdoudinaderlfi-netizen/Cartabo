"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Library, Maximize2 } from "lucide-react";
import { SANDBOX_PAGE } from "@/lib/cours-html/catalogue-regles";
import { appliquerDemande, lireReponsePage } from "@/lib/cours-html/pont-regles";
import { useMedias } from "../medias-contexte";
import type { ViewerProps } from "../types";
import type { PropsBibliotheque } from "./schema";
import { ResumeTravail } from "./resume";

/**
 * La page dans un cadre isolé (sans allow-same-origin : elle ne lit ni la
 * session ni Cartabo). Le serveur décide du corrigé et des outils d'aide ;
 * le travail de l'élève arrive ici par messages (voir lib/cours-html/pont.ts),
 * acceptés seulement s'ils viennent de CE cadre.
 */
export function Viewer({ props, langue, blocId, reponse, onReponse, corrige }: ViewerProps<PropsBibliotheque>) {
  const t = useTranslations("studio.blocs.bibliotheque");
  const { pageBibliotheque, deposer, rendrePage } = useMedias();
  const cadre = useRef<HTMLIFrameElement>(null);
  // Dernière réponse connue, lue par référence : plusieurs messages peuvent arriver avant le rendu suivant.
  const derniere = useRef(lireReponsePage(reponse));
  derniere.current = lireReponsePage(reponse);
  const outils = useRef({ onReponse, deposer, rendrePage, t });
  outils.current = { onReponse, deposer, rendrePage, t };

  useEffect(() => {
    const ecouter = async (e: MessageEvent) => {
      const fenetre = cadre.current?.contentWindow;
      if (!fenetre || e.source !== fenetre) return;
      const d = e.data as { type?: unknown; id?: unknown; chemin?: unknown; donnees?: unknown } | null;
      if (!d || d.type !== "cartabo-api" || typeof d.id !== "number") return;
      const { onReponse: enregistrer, deposer: envoyer, rendrePage: rendre, t: tr } = outils.current;
      const repondre = (status: number, corps: Record<string, unknown>) => fenetre.postMessage({ type: "cartabo-api-reponse", id: d.id, status, corps }, "*");
      const effet = appliquerDemande(derniere.current, { chemin: d.chemin, donnees: d.donnees }, !!enregistrer);
      if (effet.type === "refus") return repondre(effet.status, { error: tr(`pont.${effet.raison}`) });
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
  }, [blocId]);

  if (!props.page) return <p className="rounded-xl bg-space-surface2 p-3 text-sm text-ink-muted">{t("absente")}</p>;
  const src = pageBibliotheque?.(props.page, props.languePage === "auto" ? langue : props.languePage);
  if (!src) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-space-surface2 p-3 text-sm text-ink-secondary">
        <Library className="h-5 w-5 text-vert" aria-hidden />
        {t("ailleurs")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <iframe
        ref={cadre}
        src={src}
        title={t("cadre")}
        sandbox={SANDBOX_PAGE}
        referrerPolicy="no-referrer"
        className="w-full rounded-2xl border border-space-border bg-white"
        style={{ height: props.hauteur }}
      />
      <a href={src} target="_blank" rel="noopener noreferrer" className="btn-secondary min-h-11 w-fit">
        <Maximize2 className="h-4 w-4" aria-hidden />
        {t("pleinEcran")}
      </a>
      {corrige && !onReponse && <ResumeTravail reponse={derniere.current} />}
    </div>
  );
}
