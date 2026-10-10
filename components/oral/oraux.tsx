import { getLocale, getTranslations } from "next-intl/server";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { formaterNote } from "@/lib/notes-regles";
import { NIVEAUX, NOTE_SUR } from "@/lib/oral-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import type { OralPublie } from "@/lib/oral";

/** Jauge d'un critère : autant de segments pleins que le niveau atteint. */
export function JaugeNiveau({ rang }: { rang: number }) {
  return (
    <span className="flex shrink-0 gap-0.5" aria-hidden>
      {NIVEAUX.map((n, i) => (
        <span key={n} className={`h-2 w-5 rounded-full ${i <= rang ? "bg-mod-notes" : "bg-space-border"}`} />
      ))}
    </span>
  );
}

/** Oraux publiés d'un élève : la note, le niveau atteint pour chaque critère, le mot de l'enseignant. Les données viennent de lib/oral.ts, qui porte les contrôles d'accès. */
export async function Oraux({ oraux }: { oraux: OralPublie[] }) {
  const [t, langue] = await Promise.all([getTranslations("oral"), getLocale()]);
  if (oraux.length === 0) return <p className="card p-5 text-sm text-ink-secondary">{t("eleve.vide")}</p>;
  return (
    <div className="flex flex-col gap-4">
      {oraux.map((o) => (
        <article key={o.id} className="card flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
            <div className="min-w-0 flex-1 basis-56">
              <p className="eyebrow">{nomLocalise(langue, o.grille.matiere)}</p>
              <h3 className="section-title mt-1" dir="auto">{o.grille.titre}</h3>
              <p className="mt-1 text-xs text-ink-muted">
                {t("eleve.par", { nom: isoler(nomCompletLocalise(langue, o.grille.enseignant)) })}
                {o.publieeLe && <> · {formaterDate(langue, o.publieeLe)}</>}
              </p>
            </div>
            {o.note !== null && (
              <p className="shrink-0 text-2xl font-bold text-ink-primary" dir="ltr">
                {formaterNote(o.note)} <span className="text-sm font-normal text-ink-muted">/ {NOTE_SUR}</span>
              </p>
            )}
          </div>
          <ul className="flex flex-col divide-y divide-space-border">
            {o.grille.criteres.map((c) => {
              const rang = o.niveaux[c.id];
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="min-w-0 flex-1 basis-40 text-ink-primary" dir="auto">{c.nom}</span>
                  {rang !== undefined && (
                    <>
                      <JaugeNiveau rang={rang} />
                      <span className="w-28 shrink-0 text-end font-bold text-ink-primary">{t(`niveaux.${NIVEAUX[rang]}`)}</span>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {o.commentaire && (
            <div className="rounded-lg bg-sauge/60 p-3">
              <p className="eyebrow mb-1">{t("eleve.motDuProf")}</p>
              <p className="whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{o.commentaire}</p>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
