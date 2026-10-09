import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import type { ressourcesDeLEleve } from "@/lib/ressources";

/** Ressources d'une classe, rangées par matière. Les données viennent de lib/ressources.ts, qui porte les contrôles d'accès. */
export async function ListeRessources({ ressources }: { ressources: Awaited<ReturnType<typeof ressourcesDeLEleve>> }) {
  const [t, langue] = await Promise.all([getTranslations("ressources"), getLocale()]);
  if (ressources.length === 0) return <p className="card p-5 text-sm text-ink-secondary">{t("videEleve")}</p>;

  const parMatiere = new Map<string, { nom: string; ressources: typeof ressources }>();
  for (const r of ressources) {
    const groupe = parMatiere.get(r.matiere.id) ?? { nom: nomLocalise(langue, r.matiere), ressources: [] };
    groupe.ressources.push(r);
    parMatiere.set(r.matiere.id, groupe);
  }

  return (
    <div className="flex flex-col gap-4">
      {[...parMatiere.entries()].map(([id, groupe]) => (
        <section key={id} className="card p-5">
          <h3 className="section-title mb-2">{groupe.nom}</h3>
          <ul className="flex flex-col divide-y divide-space-border">
            {groupe.ressources.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-bold text-ink-primary" dir="auto">{r.titre}</p>
                  {r.description && <p className="text-sm text-ink-secondary" dir="auto">{r.description}</p>}
                  <p className="text-xs text-ink-muted">{t("par", { nom: nomCompletLocalise(langue, r.enseignant) })}</p>
                </div>
                <a href={r.lien} target="_blank" rel="noopener noreferrer" className="btn-primary">
                  <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                  {t("ouvrir")}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
