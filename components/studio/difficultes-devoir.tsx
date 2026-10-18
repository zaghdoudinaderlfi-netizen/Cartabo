import { getTranslations } from "next-intl/server";
import { CircleHelp } from "lucide-react";
import type { Difficulte } from "@/lib/studio/statistiques";

/** Page « Rendus » : parties des pages de la bibliothèque que des élèves n'ont pas comprises, avec leur nom. */
export async function DifficultesDevoir({ liste, nomEleve }: { liste: Difficulte[]; nomEleve: (id: string) => string }) {
  const t = await getTranslations("studio.devoirs.difficultes");
  return (
    <section className="card flex flex-col gap-3 p-4" aria-labelledby="titre-difficultes">
      <h2 id="titre-difficultes" className="flex items-center gap-2 font-bold text-ink-primary">
        <CircleHelp className="h-5 w-5 text-attention-texte" aria-hidden />
        {t("titre")}
      </h2>
      {liste.length === 0 ? (
        <p className="text-sm text-ink-secondary">{t("aucune")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {liste.map((d) => (
            <li key={`${d.blocId}:${d.partie ?? ""}`} className="rounded-xl border border-space-border p-3">
              <p className="font-semibold text-ink-primary" dir="auto">{d.partie ?? t("toutLaPage")}</p>
              <p className="text-sm text-ink-secondary">
                {t("eleves", { n: d.eleves.length })} : <span dir="auto">{d.eleves.map((e) => nomEleve(e.id) || e.nom).join(", ")}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
