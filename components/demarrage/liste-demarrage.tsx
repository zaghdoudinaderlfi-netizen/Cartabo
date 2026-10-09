import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CheckCircle2, Circle } from "lucide-react";
import type { Etape } from "@/lib/demarrage-regles";

/** Barre de progression de la mise en route. */
export async function Progression({ faites, total, pourcent }: { faites: number; total: number; pourcent: number }) {
  const t = await getTranslations("demarrage");
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-semibold text-ink-primary">{t("progression", { faites, total })}</span>
        <span className="text-ink-secondary" dir="ltr">{pourcent} %</span>
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={faites}
        aria-label={t("progression", { faites, total })}
        className="h-2 overflow-hidden rounded-full bg-space-surface2"
      >
        <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pourcent}%` }} />
      </div>
    </div>
  );
}

/** Les sept étapes, dans l'ordre, avec la prochaine mise en avant. */
export async function ListeDemarrage({ etapes, suivante }: { etapes: Etape[]; suivante: Etape | null }) {
  const t = await getTranslations("demarrage");
  return (
    <ol className="flex flex-col divide-y divide-space-border">
      {etapes.map((etape, i) => {
        const enCours = suivante?.cle === etape.cle;
        return (
          <li key={etape.cle} className="flex flex-wrap items-start gap-3 py-3" aria-current={enCours ? "step" : undefined}>
            {etape.faite ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" aria-label={t("faite")} />
            ) : (
              <Circle className={`mt-0.5 h-5 w-5 shrink-0 ${enCours ? "text-neon-cyan" : "text-ink-muted"}`} aria-label={t("aFaire")} />
            )}
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${etape.faite ? "text-ink-secondary" : "text-ink-primary"}`}>
                {i + 1}. {t(`etapes.${etape.cle}.titre`)}
              </p>
              <p className="text-sm text-ink-secondary">{t(`etapes.${etape.cle}.texte`)}</p>
            </div>
            <Link href={etape.lien} className={enCours ? "btn-primary" : "btn-secondary"}>
              {t(etape.faite ? "revoir" : enCours ? "commencer" : "ouvrir")}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
