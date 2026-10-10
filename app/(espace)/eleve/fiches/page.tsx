import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { fichesDeLEleve } from "@/lib/fiches-interactives";
import { nomCompletLocalise } from "@/lib/utilisateurs";

const BADGES = { rendu: "badge-succes", enCours: "badge-attention", absent: "badge-neutre" } as const;

export default async function FichesElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, langue, fiches] = await Promise.all([getTranslations("fiches.eleve"), getLocale(), fichesDeLEleve(etablissementDe(acces), acces.id)]);
  const parMatiere = new Map<string, { nom: string; fiches: typeof fiches }>();
  for (const f of fiches) {
    const groupe = parMatiere.get(f.matiere.id) ?? { nom: nomLocalise(langue, f.matiere), fiches: [] };
    groupe.fiches.push(f);
    parMatiere.set(f.matiere.id, groupe);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      {fiches.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>}
      {[...parMatiere.entries()].map(([id, groupe]) => (
        <section key={id} className="card flex flex-col gap-2 p-5">
          <h2 className="section-title">{groupe.nom}</h2>
          <ul className="flex flex-col divide-y divide-space-border">
            {groupe.fiches.map((f) => (
              <li key={f.id}>
                <Link href={`/eleve/fiches/${f.id}`} className="flex min-h-11 items-center gap-3 py-2 hover:underline">
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-ink-primary" dir="auto">{f.titre}</span>
                    <span className="block text-xs text-ink-muted">{t("par", { nom: nomCompletLocalise(langue, f.enseignant) })}</span>
                  </span>
                  {f.commente && <span className="badge-info shrink-0">{t("commente")}</span>}
                  <span className={`${BADGES[f.etat]} shrink-0`}>{t(`etat.${f.etat}`)}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted rtl:rotate-180" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
