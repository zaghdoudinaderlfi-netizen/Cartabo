import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { listerRessourcesDeLEnseignant } from "@/lib/ressources";
import { LONGUEUR_MAX_DESCRIPTION, LONGUEUR_MAX_TITRE } from "@/lib/ressources-regles";
import { LONGUEUR_MAX_LIEN } from "@/lib/tableau-de-bord-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { enregistrerRessourceAction, supprimerRessourceAction } from "../../../ressources-actions";

type Classe = { id: string; nom: string };

function Champs({ t, matiereId, classes, ressource }: { t: Awaited<ReturnType<typeof getTranslations<"ressources">>>; matiereId: string; classes: Classe[]; ressource?: { id: string; titre: string; description: string | null; lien: string; classeIds: string[] } }) {
  return (
    <>
      <input type="hidden" name="matiereId" value={matiereId} />
      {ressource && <input type="hidden" name="id" value={ressource.id} />}
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champTitre")}</span>
        <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} defaultValue={ressource?.titre ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champLien")}</span>
        <input name="lien" type="url" inputMode="url" required maxLength={LONGUEUR_MAX_LIEN} defaultValue={ressource?.lien ?? ""} placeholder="https://" className="input" dir="ltr" />
      </label>
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="field-label">{t("champDescription")}</span>
        <textarea name="description" rows={2} maxLength={LONGUEUR_MAX_DESCRIPTION} defaultValue={ressource?.description ?? ""} className="input" dir="auto" />
      </label>
      {classes.length > 1 && (
        <fieldset className="sm:col-span-2">
          <legend className="field-label mb-1">{t("classes")}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {classes.map((c) => (
              <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                <input type="checkbox" name="classeId" value={c.id} defaultChecked={ressource ? ressource.classeIds.includes(c.id) : false} />
                {isoler(c.nom)}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t("classesAide")}</p>
        </fieldset>
      )}
    </>
  );
}

/** Logiciels et liens d'une matière de l'enseignant. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function RessourcesMatierePage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("ressources"), getLocale()]);
  const donnees = await listerRessourcesDeLEnseignant(etablissementDe(acces), acces.id, matiereId);
  if (!donnees) notFound();
  const { matiere, classes, ressources } = donnees;
  const nomClasse = new Map(classes.map((c) => [c.id, c.nom]));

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

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-5">
          <h2 className="section-title mb-4">{t("ajouter")}</h2>
          <FormulaireAction action={enregistrerRessourceAction} className="grid gap-3 sm:grid-cols-2">
            <Champs t={t} matiereId={matiere.id} classes={classes} />
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary">{t("ajouter")}</button>
            </div>
          </FormulaireAction>
        </section>

        {ressources.length === 0 ? (
          <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {ressources.map((r) => (
              <li key={r.id} className="card p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-heading text-lg font-bold text-ink-primary" dir="auto">{r.titre}</p>
                    {r.description && <p className="text-sm text-ink-secondary" dir="auto">{r.description}</p>}
                    <p className="mt-1 break-all text-xs text-ink-muted" dir="ltr">{r.lien}</p>
                    <p className="mt-1 text-xs text-ink-muted">{t("pour", { classes: r.classeIds.map((id) => isoler(nomClasse.get(id) ?? "")).join(" · ") })}</p>
                  </div>
                  <a href={r.lien} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                    <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                    {t("ouvrir")}
                  </a>
                </div>
                <details className="mt-3 border-t border-space-border pt-3">
                  <summary className="link-muted cursor-pointer text-sm">{t("modifier")}</summary>
                  <FormulaireAction action={enregistrerRessourceAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Champs t={t} matiereId={matiere.id} classes={classes} ressource={r} />
                    <div className="sm:col-span-2">
                      <button type="submit" className="btn-secondary">{t("enregistrer")}</button>
                    </div>
                  </FormulaireAction>
                  <FormulaireAction action={supprimerRessourceAction} confirmation={t("supprimerConfirmer", { titre: r.titre })} className="mt-3">
                    <input type="hidden" name="id" value={r.id} />
                    <button type="submit" className="btn-danger">{t("supprimer")}</button>
                  </FormulaireAction>
                </details>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      <p className="text-xs text-ink-muted">{t("externe")}</p>
    </div>
  );
}
