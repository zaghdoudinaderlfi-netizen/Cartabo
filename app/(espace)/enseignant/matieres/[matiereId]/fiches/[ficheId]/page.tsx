import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { ficheAModifier } from "@/lib/fiches-interactives";
import { LONGUEUR_MAX_CONSIGNE, LONGUEUR_MAX_TITRE } from "@/lib/fiches-interactives-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { EditeurFiche } from "@/components/fiches/editeur-fiche";
import { enregistrerReglagesAction, publierFicheAction, supprimerFicheAction } from "../../../../fiches-actions";

/** Un document interactif de l'enseignant : l'éditeur des zones, la publication, les réglages. Un document qui n'est pas le sien, ou d'une autre matière : introuvable. */
export default async function FicheEnseignantPage({ params }: { params: Promise<{ matiereId: string; ficheId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, ficheId }, t, langue] = await Promise.all([params, getTranslations("fiches"), getLocale()]);
  const fiche = await ficheAModifier(etablissementDe(acces), acces.id, ficheId);
  if (!fiche || fiche.matiere.id !== matiereId) notFound();
  const base = `${adresseMatiere(fiche.matiere.id)}/fiches`;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={base} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retourListe", { matiere: nomLocalise(langue, fiche.matiere) })}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="page-title" dir="auto">{fiche.titre}</h1>
          <span className={fiche.publie ? "badge-succes" : "badge-neutre"}>{t(fiche.publie ? "fiche.publieeBadge" : "fiche.brouillon")}</span>
        </div>
        {fiche.consigne && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-secondary" dir="auto">{fiche.consigne}</p>}
      </div>

      <section className="card animate-fade-in-up flex flex-col gap-3 p-5">
        <p className="text-sm text-ink-secondary">{t(!fiche.pret ? "fiche.sansContenu" : fiche.publie ? "fiche.etatPubliee" : "fiche.etatBrouillon")}</p>
        {fiche.reponses > 0 && <p className="text-sm text-ink-secondary">{t("fiche.dejaCommencee", { n: fiche.reponses })}</p>}
        <fieldset disabled={acces.isDemo} className="flex flex-wrap items-center gap-2">
          <FormulaireAction action={publierFicheAction}>
            <input type="hidden" name="id" value={fiche.id} />
            <input type="hidden" name="publie" value={fiche.publie ? "non" : "oui"} />
            <button type="submit" disabled={!fiche.publie && !fiche.pret} className={fiche.publie ? "btn-secondary" : "btn-primary"}>{t(fiche.publie ? "fiche.depublier" : "fiche.publier")}</button>
          </FormulaireAction>
          <Link href={`${base}/${fiche.id}/rendus`} className="btn-secondary">{t("fiche.rendus")}</Link>
        </fieldset>
      </section>

      {fiche.pret && <EditeurFiche ficheId={fiche.id} source={fiche.source} html={fiche.html} pages={fiche.pages} zonesInitiales={fiche.zones} gele={acces.isDemo} />}

      <details className="card animate-fade-in-up p-5">
        <summary className="section-title cursor-pointer">{t("fiche.reglages")}</summary>
        <fieldset disabled={acces.isDemo} className="contents">
          <FormulaireAction action={enregistrerReglagesAction} className="mt-4 flex flex-col gap-3">
            <input type="hidden" name="id" value={fiche.id} />
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("nouvelle.champTitre")}</span>
              <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} defaultValue={fiche.titre} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("nouvelle.champConsigne")}</span>
              <textarea name="consigne" rows={2} maxLength={LONGUEUR_MAX_CONSIGNE} defaultValue={fiche.consigne} className="input" dir="auto" />
            </label>
            {fiche.classes.length > 1 && (
              <fieldset>
                <legend className="field-label mb-1">{t("nouvelle.classes")}</legend>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {fiche.classes.map((c) => (
                    <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                      <input type="checkbox" name="classeId" value={c.id} defaultChecked={fiche.classeIds.includes(c.id)} />
                      {isoler(c.nom)}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-ink-muted">{t("nouvelle.classesAide")}</p>
              </fieldset>
            )}
            <div><button type="submit" className="btn-secondary">{t("fiche.enregistrer")}</button></div>
          </FormulaireAction>
          <FormulaireAction action={supprimerFicheAction} confirmation={t("fiche.supprimerConfirmer", { titre: fiche.titre })} className="mt-4 border-t border-space-border pt-4">
            <input type="hidden" name="id" value={fiche.id} />
            <input type="hidden" name="matiereId" value={fiche.matiere.id} />
            <button type="submit" className="btn-danger">{t("fiche.supprimer")}</button>
          </FormulaireAction>
        </fieldset>
      </details>
    </div>
  );
}
