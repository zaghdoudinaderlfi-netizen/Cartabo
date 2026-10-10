import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { aujourdHui } from "@/lib/absences-regles";
import { appelsDuJour } from "@/lib/edt";
import { formaterPlage } from "@/lib/edt-regles";
import { dateIso, parserDate } from "@/lib/structure-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";

const COULEUR = {
  fait: "bg-succes-fond text-succes-texte",
  aFaire: "bg-attention-fond text-attention-texte",
  nonFait: "bg-erreur-fond text-erreur-texte",
  aVenir: "bg-space-surface2 text-ink-secondary",
} as const;

// Suivi des appels : pour un jour, chaque cours de l'emploi du temps et l'état
// de son appel. La vie scolaire ouvre la feuille pour la corriger, ou la faire.
export default async function AppelsVieScolairePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const acces = await exigerRole("VIE_SCOLAIRE");
  const etablissementId = etablissementDe(acces);
  const [t, ta, langue, { date: demandee }] = await Promise.all([getTranslations("edt"), getTranslations("absences"), getLocale(), searchParams]);
  const jour = aujourdHui();
  const voulue = parserDate(demandee);
  const date = voulue && voulue <= jour ? voulue : jour;
  const cours = await appelsDuJour(etablissementId, date);
  const compte = (s: keyof typeof COULEUR) => cours.filter((c) => c.suivi === s).length;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("suivi.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("suivi.intro")}</p>
      </div>

      <form method="get" className="card flex flex-wrap items-end gap-3 p-4 animate-fade-in-up">
        <label className="flex flex-col gap-1">
          <span className="field-label">{ta("date")}</span>
          <input type="date" name="date" required defaultValue={dateIso(date)} max={dateIso(jour)} className="input" />
        </label>
        <button type="submit" className="btn-secondary">{ta("appel.afficher")}</button>
        <p className="ms-auto flex flex-wrap gap-2 text-xs font-bold">
          {(["nonFait", "aFaire", "fait"] as const).map((s) => (
            <span key={s} className={`rounded-full px-2.5 py-1 ${COULEUR[s]}`}>{t(`suivi.compte.${s}`, { n: compte(s) })}</span>
          ))}
        </p>
      </form>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{formaterDate(langue, date)}</h2>
        {cours.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("suivi.aucunCours")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {cours.map((c) => (
              <li key={c.id}>
                <Link href={`/vie-scolaire/appels/${c.id}?date=${dateIso(date)}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 hover:bg-sauge/40">
                  <span className="w-28 shrink-0 text-sm font-bold text-ink-primary" dir="ltr">{formaterPlage(c)}</span>
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="font-semibold text-ink-primary">{isoler(c.enseignement.classe.nom)}</span>
                    <span className="text-sm text-ink-secondary"> · {nomLocalise(langue, c.enseignement.matiere)} · {nomCompletLocalise(langue, c.enseignement.enseignant)}</span>
                  </span>
                  {c.suivi === "fait" && <span className="text-xs text-ink-muted">{ta("appel.resume", { absents: c.absents, retards: c.retards })}</span>}
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${COULEUR[c.suivi]}`}>{t(`appel.${c.suivi}`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
