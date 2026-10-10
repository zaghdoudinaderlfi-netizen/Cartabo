import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { formaterNote } from "@/lib/notes-regles";
import { evaluationDeLEleve } from "@/lib/oral";
import { LONGUEUR_MAX_COMMENTAIRE, NIVEAUX, NOTE_SUR } from "@/lib/oral-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { enregistrerEvaluationOraleAction, retirerEvaluationOraleAction } from "../../../../../oral-actions";

/** L'oral d'un élève sur une grille de l'enseignant : un niveau par critère, un commentaire. Un élève hors des classes de la grille : introuvable. */
export default async function EvaluationOralePage({ params }: { params: Promise<{ matiereId: string; grilleId: string; eleveId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, grilleId, eleveId }, t, langue] = await Promise.all([params, getTranslations("oral"), getLocale()]);
  const donnees = await evaluationDeLEleve(etablissementDe(acces), acces.id, grilleId, eleveId);
  if (!donnees || donnees.grille.matiere.id !== matiereId) notFound();
  const { grille, eleve, classe, niveaux, note, commentaire, publieeLe, existe, suivantId } = donnees;
  const base = `${adresseMatiere(grille.matiere.id)}/oral/${grille.id}`;
  const poidsDifferents = grille.criteres.some((c) => c.poids !== grille.criteres[0].poids);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={base} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          <span dir="auto">{grille.titre}</span>
        </Link>
        {classe && <p className="eyebrow mt-3">{isoler(classe.nom)}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="page-title">{nomCompletLocalise(langue, eleve)}</h1>
          {publieeLe && note !== null ? (
            <span className="badge-succes" dir="ltr">{formaterNote(note)} / {NOTE_SUR}</span>
          ) : existe ? (
            <span className="badge-attention">{t("suivi.brouillon")}</span>
          ) : (
            <span className="badge-neutre">{t("suivi.aEvaluer")}</span>
          )}
        </div>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-5">
          <FormulaireAction action={enregistrerEvaluationOraleAction} className="flex flex-col gap-5">
            <input type="hidden" name="grilleId" value={grille.id} />
            <input type="hidden" name="eleveId" value={eleve.id} />
            {grille.criteres.map((c) => (
              <fieldset key={c.id}>
                <legend className="mb-2 font-bold text-ink-primary">
                  <span dir="auto">{c.nom}</span>
                  {poidsDifferents && <span className="ms-2 text-xs font-normal text-ink-muted">{t("grille.poids", { n: c.poids })}</span>}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {NIVEAUX.map((n, rang) => (
                    <label key={n} className="cursor-pointer">
                      <input type="radio" name={`niveau-${c.id}`} value={rang} defaultChecked={niveaux[c.id] === rang} className="peer sr-only" />
                      <span className="flex min-h-11 items-center rounded-lg border border-space-border px-3 text-sm text-ink-primary peer-checked:border-vert peer-checked:bg-vert peer-checked:font-bold peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-vert sm:min-h-9">
                        {t(`niveaux.${n}`)}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("evaluation.champCommentaire")}</span>
              <textarea name="commentaire" rows={3} maxLength={LONGUEUR_MAX_COMMENTAIRE} defaultValue={commentaire} className="input" dir="auto" />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" name="publier" value="oui" className="btn-primary">{t(publieeLe ? "evaluation.corriger" : "evaluation.publier")}</button>
              {!publieeLe && <button type="submit" name="publier" value="non" className="btn-secondary">{t("evaluation.brouillon")}</button>}
            </div>
            <p className="text-xs text-ink-muted">{t(publieeLe ? "evaluation.aidePubliee" : "evaluation.aide")}</p>
          </FormulaireAction>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {existe ? (
            <FormulaireAction action={retirerEvaluationOraleAction} confirmation={t("evaluation.retirerConfirmer", { nom: nomCompletLocalise(langue, eleve) })}>
              <input type="hidden" name="grilleId" value={grille.id} />
              <input type="hidden" name="eleveId" value={eleve.id} />
              <input type="hidden" name="matiereId" value={grille.matiere.id} />
              <button type="submit" className="btn-danger">{t("evaluation.retirer")}</button>
            </FormulaireAction>
          ) : (
            <span />
          )}
          {suivantId && (
            <Link href={`${base}/${suivantId}`} className="btn-secondary">
              {t("evaluation.suivant")}
              <span aria-hidden className="rtl:hidden"> →</span>
              <span aria-hidden className="hidden rtl:inline"> ←</span>
            </Link>
          )}
        </div>
      </fieldset>
    </div>
  );
}
