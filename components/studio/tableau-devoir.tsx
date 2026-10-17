import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Download, TriangleAlert } from "lucide-react";
import type { Statistiques } from "@/lib/studio/statistiques";

const pourcent = (v: number) => `${Math.round(v * 100)} %`;

/**
 * Tableau de bord d'un devoir : taux de rendu, moyenne, élèves en retard,
 * réussite par question (barres d'une seule teinte, valeur écrite à côté) et
 * les questions les plus échouées ; export CSV.
 */
export async function TableauDevoir({ stats, devoirId, nomEleve }: { stats: Statistiques; devoirId: string; nomEleve: (id: string) => string }) {
  const t = await getTranslations("studio.tableau");
  const tuile = "card flex flex-col gap-1 p-4";
  return (
    <section className="flex flex-col gap-4" aria-labelledby="titre-tableau">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="titre-tableau" className="section-title">{t("titre")}</h2>
        <Link href={`/api/studio/devoirs/${devoirId}/csv`} prefetch={false} className="btn-secondary min-h-11">
          <Download className="h-4 w-4" aria-hidden />
          {t("exporter")}
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className={tuile}>
          <span className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("tauxDeRendu")}</span>
          <span className="font-heading text-3xl font-extrabold text-ink-primary">{pourcent(stats.tauxDeRendu)}</span>
          <span className="text-sm text-ink-secondary">{t("rendus", { rendues: stats.rendues, eleves: stats.eleves })}</span>
        </div>
        <div className={tuile}>
          <span className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("moyenne")}</span>
          <span className="font-heading text-3xl font-extrabold text-ink-primary">{stats.moyenneSur20 === null ? "—" : `${stats.moyenneSur20.toLocaleString("fr-FR")} / 20`}</span>
          <span className="text-sm text-ink-secondary">{t("moyenneAide")}</span>
        </div>
        <div className={tuile}>
          <span className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("enRetard")}</span>
          <span className={`font-heading text-3xl font-extrabold ${stats.enRetard.length ? "text-attention-texte" : "text-ink-primary"}`}>{stats.enRetard.length}</span>
          <span className="text-sm text-ink-secondary">{t("enRetardAide")}</span>
        </div>
      </div>

      {stats.questions.length > 0 && (
        <div className="card flex flex-col gap-3 p-5">
          <h3 className="font-bold text-ink-primary">{t("parQuestion")}</h3>
          <p className="text-xs text-ink-muted">{t("parQuestionAide")}</p>
          <ul className="flex flex-col gap-2.5">
            {stats.questions.map((q) => (
              <li key={q.blocId} className="grid grid-cols-[2.5rem_1fr_3.5rem] items-center gap-3 sm:grid-cols-[2.5rem_minmax(0,16rem)_1fr_3.5rem]" title={t("infobulle", { rang: q.rang, reussite: pourcent(q.reussite), copies: q.copies })}>
                <span className="text-sm font-bold text-ink-secondary">{t("q", { n: q.rang })}</span>
                <span className="hidden truncate text-sm text-ink-secondary sm:block" dir="auto">{q.libelle}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-space-surface2" aria-hidden>
                  <span className="block h-full rounded-full bg-vert" style={{ width: `${Math.max(q.reussite * 100, q.reussite > 0 ? 2 : 0)}%` }} />
                </span>
                <span className="text-end text-sm font-bold text-ink-primary">{pourcent(q.reussite)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {stats.plusEchouees.length > 0 && (
          <div className="card flex flex-col gap-2 p-5">
            <h3 className="font-bold text-ink-primary">{t("plusEchouees")}</h3>
            <ol className="flex flex-col gap-1.5">
              {stats.plusEchouees.map((q) => (
                <li key={q.blocId} className="flex items-center gap-2 text-sm">
                  <TriangleAlert className="h-4 w-4 shrink-0 text-attention-texte" aria-hidden />
                  <span className="font-bold text-ink-primary">{t("q", { n: q.rang })}</span>
                  <span className="min-w-0 flex-1 truncate text-ink-secondary" dir="auto">{q.libelle}</span>
                  <span className="font-bold text-ink-primary">{pourcent(q.reussite)}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {stats.enRetard.length > 0 && (
          <div className="card flex flex-col gap-2 p-5">
            <h3 className="font-bold text-ink-primary">{t("elevesEnRetard")}</h3>
            <ul className="flex flex-col gap-1.5 text-sm">
              {stats.enRetard.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2">
                  <span className="text-ink-primary">{nomEleve(e.id)}</span>
                  <span className={e.sorte === "nonRendu" ? "badge-attention" : "badge-neutre"}>{t(`retard.${e.sorte}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
