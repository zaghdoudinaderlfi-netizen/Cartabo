import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import type { coursDeLEleve } from "@/lib/cours";

/** Cours d'une classe : par matière, les chapitres et leurs leçons publiées. Les données viennent de lib/cours.ts, qui porte les contrôles d'accès. */
export async function ListeCours({ chapitres, base }: { chapitres: Awaited<ReturnType<typeof coursDeLEleve>>; /** Adresse des leçons : /eleve/cours ou /parent/cours. */ base: string }) {
  const [t, langue] = await Promise.all([getTranslations("cours.eleve"), getLocale()]);
  if (chapitres.length === 0) return <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>;

  const parMatiere = new Map<string, { nom: string; chapitres: typeof chapitres }>();
  for (const c of chapitres) {
    const groupe = parMatiere.get(c.matiere.id) ?? { nom: nomLocalise(langue, c.matiere), chapitres: [] };
    groupe.chapitres.push(c);
    parMatiere.set(c.matiere.id, groupe);
  }

  return (
    <div className="flex flex-col gap-4">
      {[...parMatiere.entries()].map(([id, groupe]) => (
        <section key={id} className="card flex flex-col gap-4 p-5">
          <h3 className="section-title">{groupe.nom}</h3>
          {groupe.chapitres.map((c) => (
            <div key={c.id}>
              <p className="eyebrow" dir="auto">{c.titre}</p>
              <p className="text-xs text-ink-muted">{t("par", { nom: nomCompletLocalise(langue, c.enseignant) })}</p>
              <ul className="mt-1 flex flex-col divide-y divide-space-border">
                {c.lecons.map((l) => (
                  <li key={l.id}>
                    <Link href={`${base}/${l.id}`} className="flex min-h-11 items-center gap-3 py-2 font-bold text-ink-primary hover:underline">
                      <span className="min-w-0 flex-1" dir="auto">{l.titre}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted rtl:rotate-180" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
