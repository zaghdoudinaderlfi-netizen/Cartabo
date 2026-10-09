import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { listerClassesDuSuivi } from "@/lib/absences";
import { listerNotesDeLaClasse } from "@/lib/notes";
import { formaterNote } from "@/lib/notes-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";

export default async function NotesDirectionPage({ searchParams }: { searchParams: Promise<{ classe?: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, tc, langue, classes, { classe: classeDemandee }] = await Promise.all([
    getTranslations("notes"),
    getTranslations("cahier.direction"),
    getLocale(),
    listerClassesDuSuivi(etablissementId),
    searchParams,
  ]);

  // La classe vient de l'adresse : on ne retient qu'une classe de cet établissement.
  const classe = classes.find((c) => c.id === classeDemandee) ?? classes[0];
  const donnees = classe ? await listerNotesDeLaClasse(etablissementId, classe.id) : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("direction.intro")}</p>
      </div>

      {!classe || !donnees ? (
        <p className="card animate-fade-in-up p-6 text-sm text-ink-secondary">{tc("aucuneClasse")}</p>
      ) : (
        <>
          <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={tc("classes")}>
            {classes.map((c) => (
              <Link
                key={c.id}
                href={`/direction/notes?classe=${c.id}`}
                aria-current={c.id === classe.id ? "page" : undefined}
                className={c.id === classe.id ? "btn-primary" : "btn-secondary"}
              >
                {isoler(c.nom)}
              </Link>
            ))}
          </nav>

          <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
            {donnees.evaluations.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("enseignant.aucune")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-space-border">
                {donnees.evaluations.map((e) => (
                  <li key={e.id} className="py-3">
                    <details>
                      <summary className="cursor-pointer">
                        <span className="font-semibold text-ink-primary" dir="auto">{e.titre}</span>
                        <span className="block text-sm text-ink-secondary">
                          {nomLocalise(langue, e.matiere)} · {formaterDate(langue, e.date)} · {nomLocalise(langue, e.periode)} ·{" "}
                          {t("surBareme", { bareme: formaterNote(e.bareme) })}
                          {e.enseignant && ` · ${nomCompletLocalise(langue, e.enseignant)}`}
                        </span>
                        <span className="block text-xs text-ink-muted">{t("direction.nbNotes", { n: e.notes.length })}</span>
                      </summary>
                      {e.notes.length > 0 && (
                        <ul className="mt-2 flex flex-col divide-y divide-space-border ps-4">
                          {e.notes.map((n) => (
                            <li key={n.id} className="flex items-baseline gap-3 py-1.5 text-sm">
                              <span className="min-w-0 flex-1 text-ink-primary">{nomCompletLocalise(langue, n.eleve)}</span>
                              {n.valeur !== null ? (
                                <span className="font-semibold text-ink-primary" dir="ltr">
                                  {formaterNote(n.valeur)} <span className="font-normal text-ink-muted">/ {formaterNote(e.bareme)}</span>
                                </span>
                              ) : (
                                <span className="text-ink-secondary">{t("absent")}</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="text-xs text-ink-muted">{t("sansMoyenne")}</p>
        </>
      )}
    </div>
  );
}
