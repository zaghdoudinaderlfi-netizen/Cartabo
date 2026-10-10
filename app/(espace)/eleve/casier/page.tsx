import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { casiersDeLEleve } from "@/lib/casier";
import { nomCompletLocalise } from "@/lib/utilisateurs";

export default async function CasiersElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, langue, casiers] = await Promise.all([getTranslations("casier.eleve"), getLocale(), casiersDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      {casiers.length === 0 ? (
        <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>
      ) : (
        <ul className="card flex flex-col divide-y divide-space-border px-5">
          {casiers.map((c) => (
            <li key={c.id}>
              <Link href={`/eleve/casier/${c.id}`} className="flex min-h-11 items-center gap-3 py-3 hover:underline">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink-primary" dir="auto">{c.titre}</span>
                  <span className="block text-xs text-ink-muted">
                    {nomLocalise(langue, c.matiere)} · {t("par", { nom: nomCompletLocalise(langue, c.enseignant) })}
                    {c.pourLe && <> · {t("pourLe", { date: formaterDate(langue, c.pourLe) })}</>}
                  </span>
                </span>
                {c.commente && <span className="badge-info shrink-0">{t("commente")}</span>}
                <span className={`shrink-0 ${c.fichiers > 0 ? "badge-succes" : c.ouvert ? "badge-attention" : "badge-neutre"}`}>{t(c.fichiers > 0 ? "depose" : c.ouvert ? "aFaire" : "ferme")}</span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted rtl:rotate-180" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
