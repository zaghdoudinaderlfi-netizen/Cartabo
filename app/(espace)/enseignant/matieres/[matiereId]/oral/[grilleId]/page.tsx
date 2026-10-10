import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { formaterNote } from "@/lib/notes-regles";
import { evaluationsDeLaGrille } from "@/lib/oral";
import { NOTE_SUR } from "@/lib/oral-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { ChampsGrille } from "@/components/oral/champs-grille";
import { enregistrerGrilleAction, supprimerGrilleAction } from "../../../../oral-actions";

/** Une grille d'oral de l'enseignant : où en est chaque élève, classe par classe. Une grille qui n'est pas la sienne, ou d'une autre matière : introuvable. */
export default async function GrilleOralPage({ params }: { params: Promise<{ matiereId: string; grilleId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, grilleId }, t, langue] = await Promise.all([params, getTranslations("oral"), getLocale()]);
  const donnees = await evaluationsDeLaGrille(etablissementDe(acces), acces.id, grilleId);
  if (!donnees || donnees.grille.matiere.id !== matiereId) notFound();
  const { grille, classes } = donnees;
  const base = `${adresseMatiere(grille.matiere.id)}/oral`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={base} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retourListe", { matiere: nomLocalise(langue, grille.matiere) })}
        </Link>
        <h1 className="page-title mt-1" dir="auto">{grille.titre}</h1>
        {grille.consigne && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{grille.consigne}</p>}
        <p className="mt-2 text-xs text-ink-muted">{t("horsMoyenne")}</p>
      </div>

      {classes.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("suivi.aucuneClasse")}</p>}
      {classes.map((classe) => (
        <section key={classe.id} className="card animate-fade-in-up flex flex-col gap-2 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="section-title">{isoler(classe.nom)}</h2>
            <p className="text-sm text-ink-secondary">{t("suivi.avancement", { n: classe.eleves.filter((e) => e.evaluation?.publieeLe).length, total: classe.eleves.length })}</p>
          </div>
          {classe.eleves.length === 0 && <p className="text-sm text-ink-secondary">{t("suivi.aucunEleve")}</p>}
          <ul className="flex flex-col divide-y divide-space-border">
            {classe.eleves.map(({ eleve, evaluation }) => (
              <li key={eleve.id}>
                <Link href={`${base}/${grille.id}/${eleve.id}`} className="flex min-h-11 items-center gap-3 py-2 hover:underline">
                  <span className="min-w-0 flex-1 font-bold text-ink-primary">{nomCompletLocalise(langue, eleve)}</span>
                  {evaluation?.publieeLe && evaluation.note !== null ? (
                    <span className="badge-succes shrink-0" dir="ltr">{formaterNote(evaluation.note)} / {NOTE_SUR}</span>
                  ) : evaluation ? (
                    <span className="badge-attention shrink-0">{t("suivi.brouillon")}</span>
                  ) : (
                    <span className="badge-neutre shrink-0">{t("suivi.aEvaluer")}</span>
                  )}
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted rtl:rotate-180" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <fieldset disabled={acces.isDemo} className="contents">
        <details className="card animate-fade-in-up p-5">
          <summary className="section-title cursor-pointer">{t("grille.reglages")}</summary>
          <FormulaireAction action={enregistrerGrilleAction} className="mt-4 flex flex-col gap-3">
            <ChampsGrille matiereId={grille.matiere.id} classes={grille.toutesLesClasses} grille={grille} />
            <div><button type="submit" className="btn-secondary">{t("grille.enregistrer")}</button></div>
          </FormulaireAction>
          <div className="mt-4 border-t border-space-border pt-4">
            <FormulaireAction action={supprimerGrilleAction} confirmation={t("grille.supprimerConfirmer", { titre: grille.titre })}>
              <input type="hidden" name="id" value={grille.id} />
              <input type="hidden" name="matiereId" value={grille.matiere.id} />
              <button type="submit" className="btn-danger">{t("grille.supprimer")}</button>
            </FormulaireAction>
          </div>
        </details>
      </fieldset>
    </div>
  );
}
