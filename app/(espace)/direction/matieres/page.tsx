import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { lireProgramme, listerMatieres, listerNiveaux, listerSections } from "@/lib/structure";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import {
  ajouterMatieresCourantesAction,
  creerMatiereAction,
  enregistrerProgrammeAction,
  reglerCalculatriceAction,
  renommerMatiereAction,
  supprimerMatiereAction,
} from "../structure-actions";

export default async function MatieresPage({
  searchParams,
}: {
  searchParams: Promise<{ niveau?: string; section?: string }>;
}) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, langue, matieres, niveaux, sections, demande] = await Promise.all([
    getTranslations("structure"),
    getLocale(),
    listerMatieres(etablissementId),
    listerNiveaux(etablissementId),
    listerSections(etablissementId),
    searchParams,
  ]);

  // Niveau et section viennent de l'adresse : seuls ceux de cet établissement comptent.
  const niveau = niveaux.find((n) => n.id === demande.niveau) ?? niveaux[0];
  const section = niveau?.cycle === "LYCEE" ? sections.find((s) => s.id === demande.section) : undefined;
  const programme = niveau ? await lireProgramme(etablissementId, niveau.id, section?.id ?? null) : new Map<string, number>();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("matieres.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("matieres.intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="section-title flex-1">{t("matieres.liste")}</h2>
            <FormulaireAction action={ajouterMatieresCourantesAction}>
              <button type="submit" className="btn-secondary">{t("matieres.ajouterCourantes")}</button>
            </FormulaireAction>
          </div>

          {matieres.length === 0 ? (
            <p className="mb-4 text-sm text-ink-muted">{t("matieres.aucune")}</p>
          ) : (
            <ul className="mb-4 flex flex-col divide-y divide-space-border">
              {matieres.map((m) => (
                <li key={m.id} className="py-2">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-3 text-sm text-ink-primary">
                      <span className="flex-1">
                        <span className="font-semibold">{m.nom}</span>
                        {" · "}
                        <span dir="rtl" lang="ar">{m.nomAr}</span>
                      </span>
                      {m.calculatrice && <span className="rounded-full bg-mod-cours-fond px-2 py-0.5 text-xs font-bold text-mod-cours">{t("matieres.calculatrice")}</span>}
                      <code dir="ltr" className="text-xs text-ink-muted">{m.code}</code>
                      <span className="text-xs font-semibold text-neon-cyan">{t("matieres.modifier")}</span>
                    </summary>
                    <div className="mt-3 flex flex-wrap items-end gap-3">
                      <FormulaireAction action={renommerMatiereAction} className="flex flex-1 flex-wrap items-end gap-3">
                        <input type="hidden" name="id" value={m.id} />
                        <label className="flex flex-1 flex-col gap-1">
                          <span className="field-label">{t("matieres.nom")}</span>
                          <input name="nom" required maxLength={80} defaultValue={m.nom} className="input" dir="ltr" />
                        </label>
                        <label className="flex flex-1 flex-col gap-1">
                          <span className="field-label">{t("matieres.nomAr")}</span>
                          <input name="nomAr" required maxLength={80} defaultValue={m.nomAr} className="input" dir="rtl" lang="ar" />
                        </label>
                        <button type="submit" className="btn-secondary">{t("enregistrer")}</button>
                      </FormulaireAction>
                      <form action={reglerCalculatriceAction}>
                        <input type="hidden" name="id" value={m.id} />
                        <input type="hidden" name="autorisee" value={m.calculatrice ? "0" : "1"} />
                        <button type="submit" className="btn-secondary">{t(m.calculatrice ? "matieres.retirerCalculatrice" : "matieres.autoriserCalculatrice")}</button>
                      </form>
                      <FormulaireAction
                        action={supprimerMatiereAction}
                        confirmation={t("matieres.confirmerSuppression", { matiere: nomLocalise(langue, m) })}
                      >
                        <input type="hidden" name="id" value={m.id} />
                        <button type="submit" className="btn-danger">{t("supprimer")}</button>
                      </FormulaireAction>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}

          <h3 className="eyebrow mb-2 mt-6">{t("matieres.nouvelle")}</h3>
          <FormulaireAction action={creerMatiereAction} className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("matieres.nom")}</span>
              <input name="nom" required maxLength={80} className="input" dir="ltr" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("matieres.nomAr")}</span>
              <input name="nomAr" required maxLength={80} className="input" dir="rtl" lang="ar" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("matieres.code")}</span>
              <input name="code" required maxLength={20} placeholder="SC_PHYSIQUES" className="input" dir="ltr" />
            </label>
            <div className="flex items-end">
              <button type="submit" className="btn-primary">{t("matieres.creer")}</button>
            </div>
          </FormulaireAction>
        </section>

        {/* Coefficients par niveau */}
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("programme.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("programme.intro")}</p>

          {!niveau || matieres.length === 0 ? (
            <p className="text-sm text-ink-muted">
              {t(!niveau ? "classes.aucunNiveau" : "matieres.aucune")}{" "}
              {!niveau && (
                <Link href="/direction/etablissement" className="font-semibold text-neon-cyan underline">
                  {t("etablissement.titre")}
                </Link>
              )}
            </p>
          ) : (
            <>
              <nav className="mb-3 flex flex-wrap gap-2" aria-label={t("classes.niveau")}>
                {niveaux.map((n) => (
                  <Link
                    key={n.id}
                    href={`/direction/matieres?niveau=${n.id}`}
                    aria-current={n.id === niveau.id ? "page" : undefined}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      n.id === niveau.id
                        ? "border-neon-cyan bg-neon-cyan/15 text-ink-primary"
                        : "border-space-border text-ink-secondary hover:text-ink-primary"
                    }`}
                  >
                    {nomLocalise(langue, n)}
                  </Link>
                ))}
              </nav>

              {niveau.cycle === "LYCEE" && sections.length > 0 && (
                <nav className="mb-3 flex flex-wrap gap-2" aria-label={t("classes.section")}>
                  {[undefined, ...sections].map((s) => (
                    <Link
                      key={s?.id ?? "sans"}
                      href={`/direction/matieres?niveau=${niveau.id}${s ? `&section=${s.id}` : ""}`}
                      aria-current={s?.id === section?.id ? "page" : undefined}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        s?.id === section?.id
                          ? "border-neon-violet bg-neon-violet/15 text-ink-primary"
                          : "border-space-border text-ink-secondary hover:text-ink-primary"
                      }`}
                    >
                      {s ? nomLocalise(langue, s) : t("classes.sansSection")}
                    </Link>
                  ))}
                </nav>
              )}

              {/* `key` : changer de niveau remet les champs à leurs valeurs enregistrées. */}
              <FormulaireAction
                key={`${niveau.id}-${section?.id ?? ""}`}
                action={enregistrerProgrammeAction}
                className="flex flex-col gap-3"
              >
                <input type="hidden" name="niveauId" value={niveau.id} />
                {section && <input type="hidden" name="sectionId" value={section.id} />}
                <ul className="grid gap-2 sm:grid-cols-2">
                  {matieres.map((m) => (
                    <li key={m.id}>
                      <label className="flex items-center gap-3 rounded-lg border border-space-border px-3 py-2">
                        <span className="flex-1 text-sm text-ink-primary">{nomLocalise(langue, m)}</span>
                        <input
                          name={`coef-${m.id}`}
                          inputMode="decimal"
                          defaultValue={programme.get(m.id) ?? ""}
                          aria-label={`${t("programme.coefficient")} — ${nomLocalise(langue, m)}`}
                          placeholder="—"
                          className="input w-20 text-center"
                          dir="ltr"
                        />
                      </label>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-ink-muted">{t("programme.aide")}</p>
                <button type="submit" className="btn-primary self-start">{t("enregistrer")}</button>
              </FormulaireAction>
            </>
          )}
        </section>
      </fieldset>
    </div>
  );
}
