import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { listerEnseignementsDe } from "@/lib/absences";

export default async function CahierEnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");

  const [t, ta, langue, enseignements] = await Promise.all([
    getTranslations("cahier"),
    getTranslations("absences.appel"),
    getLocale(),
    listerEnseignementsDe(etablissementDe(acces), acces.id),
  ]);

  // Une ligne par classe, avec les matières que l'enseignant y porte.
  const classes = new Map<string, { id: string; nom: string; matieres: string[] }>();
  for (const e of enseignements) {
    const classe = classes.get(e.classe.id) ?? { id: e.classe.id, nom: e.classe.nom, matieres: [] };
    classe.matieres.push(nomLocalise(langue, e.matiere));
    classes.set(e.classe.id, classe);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("enseignant.intro")}</p>
      </div>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{ta("mesClasses")}</h2>
        {classes.size === 0 ? (
          <p className="text-sm text-ink-muted">{ta("aucuneClasse")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {[...classes.values()].map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink-primary">{isoler(c.nom)}</p>
                  <p className="text-sm text-ink-secondary">{c.matieres.join(" · ")}</p>
                </div>
                <Link href={`/enseignant/cahier/${c.id}`} className="btn-primary">{t("enseignant.ouvrir")}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
