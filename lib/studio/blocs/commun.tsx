"use client";

// Petits éléments partagés par les outils à réponse : boutons « Vérifier » et
// « Réessayer », bandeau du résultat.
import { useTranslations } from "next-intl";
import { CircleCheck, CircleX, RotateCcw } from "lucide-react";

export function BarreVerification({ corrige, juste, onVerifier, onRecommencer, desactive }: { corrige?: boolean; juste?: boolean | null; onVerifier?: () => void; onRecommencer?: () => void; desactive?: boolean }) {
  const t = useTranslations("studio.reponse");
  if (corrige) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {juste != null && (
          <p role="status" className={`flex items-center gap-1.5 text-sm font-bold ${juste ? "text-succes-texte" : "text-erreur-texte"}`}>
            {juste ? <CircleCheck className="h-5 w-5" aria-hidden /> : <CircleX className="h-5 w-5" aria-hidden />}
            {t(juste ? "juste" : "faux")}
          </p>
        )}
        {onRecommencer && (
          <button type="button" onClick={onRecommencer} className="btn-ghost min-h-11">
            <RotateCcw className="h-4 w-4" aria-hidden />
            {t("reessayer")}
          </button>
        )}
      </div>
    );
  }
  if (!onVerifier) return null;
  return (
    <button type="button" onClick={onVerifier} disabled={desactive} className="btn-secondary min-h-11 w-fit">
      {t("verifier")}
    </button>
  );
}

/** Champ de saisie de l'éditeur, avec son libellé. */
export function Champ({ libelle, children, aide }: { libelle: string; children: React.ReactNode; aide?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="field-label">{libelle}</span>
      {children}
      {aide && <span className="text-xs text-ink-muted">{aide}</span>}
    </label>
  );
}
