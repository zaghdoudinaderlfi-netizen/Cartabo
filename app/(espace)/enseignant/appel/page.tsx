import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { listerAppelsDe, listerEnseignementsDe } from "@/lib/absences";
import { formaterHeure } from "@/lib/absences-regles";
import { dateIso } from "@/lib/structure-regles";

export default async function AppelPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);

  const [t, langue, enseignements, appels] = await Promise.all([
    getTranslations("absences"),
    getLocale(),
    listerEnseignementsDe(etablissementId, acces.id),
    listerAppelsDe(etablissementId, acces.id),
  ]);

  // Une ligne par classe, avec les matières que l'enseignant y porte.
  const classes = new Map<string, { id: string; nom: string; eleves: number; matieres: string[] }>();
  for (const e of enseignements) {
    const classe = classes.get(e.classe.id) ?? { id: e.classe.id, nom: e.classe.nom, eleves: e.classe._count.eleves, matieres: [] };
    classe.matieres.push(nomLocalise(langue, e.matiere));
    classes.set(e.classe.id, classe);
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("appel.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("appel.intro")}</p>
      </div>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{t("appel.mesClasses")}</h2>
        {classes.size === 0 ? (
          <p className="text-sm text-ink-muted">{t("appel.aucuneClasse")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {[...classes.values()].map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink-primary">{isoler(c.nom)}</p>
                  <p className="text-sm text-ink-secondary">{c.matieres.join(" · ")}</p>
                  <p className="text-xs text-ink-muted">{t("appel.nbEleves", { n: c.eleves })}</p>
                </div>
                <Link href={`/enseignant/appel/${c.id}`} className="btn-primary">{t("appel.faire")}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        <h2 className="section-title mb-4">{t("appel.derniers")}</h2>
        {appels.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("appel.aucunAppel")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {appels.map((a) => {
              const absents = a.absences.filter((x) => x.type === "ABSENCE").length;
              return (
                <li key={a.id} className="py-2">
                  <Link
                    href={`/enseignant/appel/${a.classe.id}?date=${dateIso(a.date)}&heure=${a.heure}`}
                    className="flex flex-wrap items-baseline gap-x-3 gap-y-1 hover:text-neon-cyan"
                  >
                    <span className="font-semibold text-ink-primary">{isoler(a.classe.nom)}</span>
                    <span className="text-sm text-ink-secondary">
                      {formaterDate(langue, a.date)} · <span dir="ltr">{formaterHeure(a.heure)}</span> · {nomLocalise(langue, a.matiere)}
                    </span>
                    <span className="ms-auto text-xs text-ink-muted">
                      {t("appel.resume", { absents, retards: a.absences.length - absents })}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
