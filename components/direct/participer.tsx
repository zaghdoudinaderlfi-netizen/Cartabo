"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Hand, Video } from "lucide-react";
import { BATTEMENT_MS } from "@/lib/direct-regles";
import { useToast } from "@/components/ui/toast";

/**
 * Un cours en direct, côté élève : tant que cette page est ouverte, elle donne
 * signe de vie (l'enseignant voit l'élève en ligne), et l'élève peut lever ou
 * baisser la main. La main baissée par l'enseignant se baisse ici aussi.
 */
export function Participer({ coursId, lienVisio, mainInitiale }: { coursId: string; /** Salle extérieure collée par l'enseignant ; nulle quand la visio est intégrée à la page. */ lienVisio: string | null; mainInitiale: boolean }) {
  const t = useTranslations("direct.eleve");
  const { addToast } = useToast();
  const [mainLevee, setMainLevee] = useState(mainInitiale);
  const [termine, setTermine] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const signaler = useCallback(
    async (main?: boolean): Promise<boolean> => {
      const reponse = await fetch(`/api/direct/${coursId}/presence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(main === undefined ? {} : { main }),
      }).catch(() => null);
      if (!reponse) return false;
      // Le cours n'est plus proposé à cet élève : il est terminé pour lui.
      if (reponse.status === 404) {
        setTermine(true);
        return true;
      }
      if (!reponse.ok) return false;
      const etat: { enCours: boolean; mainLevee: boolean } = await reponse.json();
      setTermine(!etat.enCours);
      setMainLevee(etat.mainLevee);
      return true;
    },
    [coursId]
  );

  useEffect(() => {
    if (termine) return;
    const battre = () => void signaler();
    battre();
    const minuterie = setInterval(battre, BATTEMENT_MS);
    const auRetour = () => {
      if (!document.hidden) battre();
    };
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", auRetour);
    };
  }, [signaler, termine]);

  async function basculer() {
    setEnvoi(true);
    if (!(await signaler(!mainLevee))) addToast({ type: "error", message: t("echec") });
    setEnvoi(false);
  }

  if (termine) return <p className="text-sm text-ink-secondary" role="status">{t("termine")}</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {lienVisio && (
          <a href={lienVisio} target="_blank" rel="noopener noreferrer" className="btn-primary">
            <Video className="h-4 w-4" aria-hidden />
            {t("rejoindre")}
          </a>
        )}
        <button type="button" className={mainLevee ? "btn-primary" : "btn-secondary"} aria-pressed={mainLevee} disabled={envoi} onClick={basculer}>
          <Hand className="h-4 w-4" aria-hidden />
          {t(mainLevee ? "baisser" : "lever")}
        </button>
      </div>
      <p className="min-h-5 text-sm font-bold text-mod-absences" role="status">{mainLevee ? t("mainLevee") : ""}</p>
    </div>
  );
}
