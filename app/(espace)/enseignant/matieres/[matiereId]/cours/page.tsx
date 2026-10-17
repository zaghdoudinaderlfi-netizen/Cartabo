import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { coursDeLEnseignant } from "@/lib/cours";
import { LONGUEUR_MAX_TITRE } from "@/lib/cours-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { AccesStudio } from "@/components/studio/acces-studio";
import { deplacerAction, enregistrerChapitreAction, publierLeconAction, supprimerChapitreAction, supprimerLeconAction } from "../../../cours-actions";

type Classe = { id: string; nom: string };
type T = Awaited<ReturnType<typeof getTranslations<"cours">>>;

function ChampsChapitre({ t, matiereId, classes, chapitre }: { t: T; matiereId: string; classes: Classe[]; chapitre?: { id: string; titre: string; classeIds: string[] } }) {
  return (
    <>
      <input type="hidden" name="matiereId" value={matiereId} />
      {chapitre && <input type="hidden" name="id" value={chapitre.id} />}
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("chapitre.champTitre")}</span>
        <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} defaultValue={chapitre?.titre ?? ""} className="input" dir="auto" />
      </label>
      {classes.length > 1 && (
        <fieldset>
          <legend className="field-label mb-1">{t("chapitre.classes")}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {classes.map((c) => (
              <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                <input type="checkbox" name="classeId" value={c.id} defaultChecked={chapitre ? chapitre.classeIds.includes(c.id) : false} />
                {isoler(c.nom)}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t("chapitre.classesAide")}</p>
        </fieldset>
      )}
    </>
  );
}

/** Deux flèches pour monter ou descendre un chapitre ou une leçon d'un cran. */
function Fleches({ quoi, id, premier, dernier, monter, descendre }: { quoi: "chapitre" | "lecon"; id: string; premier: boolean; dernier: boolean; monter: string; descendre: string }) {
  return (
    <div className="flex shrink-0 gap-1">
      {([["monter", ArrowUp, monter, premier], ["descendre", ArrowDown, descendre, dernier]] as const).map(([sens, Icone, libelle, auBout]) => (
        <FormulaireAction key={sens} action={deplacerAction}>
          <input type="hidden" name="quoi" value={quoi} />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="sens" value={sens} />
          <button type="submit" disabled={auBout} aria-label={libelle} title={libelle} className="flex h-9 w-9 items-center justify-center rounded-lg border border-space-border text-ink-secondary hover:bg-sauge/50 disabled:opacity-30">
            <Icone className="h-4 w-4" aria-hidden />
          </button>
        </FormulaireAction>
      ))}
    </div>
  );
}

/** Chapitres et leçons d'une matière de l'enseignant. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function CoursMatierePage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("cours"), getLocale()]);
  const donnees = await coursDeLEnseignant(etablissementDe(acces), acces.id, matiereId);
  if (!donnees) notFound();
  const { matiere, classes, chapitres } = donnees;
  const nomClasse = new Map(classes.map((c) => [c.id, c.nom]));
  const base = `${adresseMatiere(matiere.id)}/cours`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={adresseMatiere(matiere.id)} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {nomLocalise(langue, matiere)}
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <AccesStudio etablissementId={etablissementDe(acces)} compact />

      <fieldset disabled={acces.isDemo} className="contents">
        {chapitres.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>}
        {chapitres.map((c, rang) => (
          <section key={c.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="section-title" dir="auto">{c.titre}</h2>
                <p className="text-xs text-ink-muted">{t("chapitre.pour", { classes: c.classeIds.map((id) => isoler(nomClasse.get(id) ?? "")).join(" · ") })}</p>
              </div>
              <Fleches quoi="chapitre" id={c.id} premier={rang === 0} dernier={rang === chapitres.length - 1} monter={t("chapitre.monter", { titre: c.titre })} descendre={t("chapitre.descendre", { titre: c.titre })} />
            </div>

            {c.lecons.length === 0 ? (
              <p className="text-sm text-ink-secondary">{t("chapitre.vide")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-space-border">
                {c.lecons.map((l, i) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
                    <div className="flex min-w-0 flex-1 basis-48 flex-wrap items-center gap-2">
                      <Link href={`${base}/${l.id}`} className="font-bold text-ink-primary hover:underline" dir="auto">{l.titre}</Link>
                      <span className={l.publiee ? "badge-succes" : "badge-neutre"}>{t(l.publiee ? "lecon.publieeBadge" : "lecon.brouillon")}</span>
                    </div>
                    <FormulaireAction action={publierLeconAction}>
                      <input type="hidden" name="id" value={l.id} />
                      <input type="hidden" name="publiee" value={l.publiee ? "non" : "oui"} />
                      <button type="submit" className="btn-secondary">{t(l.publiee ? "lecon.depublier" : "lecon.publier")}</button>
                    </FormulaireAction>
                    <Link href={`${base}/${l.id}`} className="btn-secondary">{t("lecon.modifier")}</Link>
                    <Fleches quoi="lecon" id={l.id} premier={i === 0} dernier={i === c.lecons.length - 1} monter={t("lecon.monter", { titre: l.titre })} descendre={t("lecon.descendre", { titre: l.titre })} />
                  </li>
                ))}
              </ul>
            )}

            <div>
              {acces.isDemo ? (
                <span className="btn-secondary opacity-50"><Icon name="ajouter" className="h-4 w-4" aria-hidden />{t("lecon.ajouter")}</span>
              ) : (
                <Link href={`${base}/nouvelle?chapitre=${c.id}`} className="btn-primary"><Icon name="ajouter" className="h-4 w-4" aria-hidden />{t("lecon.ajouter")}</Link>
              )}
            </div>

            <details className="border-t border-space-border pt-3">
              <summary className="link-muted cursor-pointer text-sm">{t("chapitre.modifier")}</summary>
              <FormulaireAction action={enregistrerChapitreAction} className="mt-3 flex flex-col gap-3">
                <ChampsChapitre t={t} matiereId={matiere.id} classes={classes} chapitre={c} />
                <div><button type="submit" className="btn-secondary">{t("chapitre.enregistrer")}</button></div>
              </FormulaireAction>
              {c.lecons.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {c.lecons.map((l) => (
                    <FormulaireAction key={l.id} action={supprimerLeconAction} confirmation={t("lecon.supprimerConfirmer", { titre: l.titre })}>
                      <input type="hidden" name="id" value={l.id} />
                      <button type="submit" className="btn-danger">{t("lecon.supprimerNommee", { titre: l.titre })}</button>
                    </FormulaireAction>
                  ))}
                </div>
              )}
              <FormulaireAction action={supprimerChapitreAction} confirmation={t("chapitre.supprimerConfirmer", { titre: c.titre })} className="mt-3">
                <input type="hidden" name="id" value={c.id} />
                <button type="submit" className="btn-danger">{t("chapitre.supprimer")}</button>
              </FormulaireAction>
            </details>
          </section>
        ))}

        <section className="card animate-fade-in-up p-5">
          <h2 className="section-title mb-4">{t("chapitre.ajouter")}</h2>
          <FormulaireAction action={enregistrerChapitreAction} className="flex flex-col gap-3">
            <ChampsChapitre t={t} matiereId={matiere.id} classes={classes} />
            <div><button type="submit" className="btn-primary">{t("chapitre.ajouter")}</button></div>
          </FormulaireAction>
        </section>
      </fieldset>
    </div>
  );
}
