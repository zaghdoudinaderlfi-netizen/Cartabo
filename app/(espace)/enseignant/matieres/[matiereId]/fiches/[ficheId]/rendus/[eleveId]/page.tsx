import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate } from "@/i18n/config";
import { renduDeLEleve } from "@/lib/fiches-interactives";
import { LONGUEUR_MAX_COMMENTAIRE } from "@/lib/fiches-interactives-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { RemplirFiche } from "@/components/fiches/remplir-fiche";
import { annoterRenduAction } from "../../../../../../fiches-actions";

/** Le compte rendu d'un élève, relu par son enseignant : ce qu'il a saisi, la correction automatique, un mot à lui laisser. */
export default async function RenduElevePage({ params }: { params: Promise<{ matiereId: string; ficheId: string; eleveId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, ficheId, eleveId }, t, langue] = await Promise.all([params, getTranslations("fiches.rendus"), getLocale()]);
  const rendu = await renduDeLEleve(etablissementDe(acces), acces.id, ficheId, eleveId);
  if (!rendu || rendu.fiche.matiere.id !== matiereId || !rendu.commence) notFound();
  const { fiche, eleve, correction } = rendu;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`${adresseMatiere(fiche.matiere.id)}/fiches/${fiche.id}/rendus`} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("titre")}
        </Link>
        <p className="eyebrow mt-3" dir="auto">{fiche.titre}</p>
        <h1 className="page-title mt-1">{nomCompletLocalise(langue, eleve)}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {rendu.rendueLe ? t("renduLe", { date: formaterDate(langue, rendu.rendueLe) }) : t("pasEncoreRendu")}
          {correction.total > 0 && <> · {t("score", { justes: correction.justes, total: correction.total })}</>}
        </p>
      </div>

      <fieldset disabled={acces.isDemo} className="card animate-fade-in-up flex flex-col gap-3 p-5">
        <FormulaireAction action={annoterRenduAction} className="flex flex-col gap-2">
          <input type="hidden" name="ficheId" value={fiche.id} />
          <input type="hidden" name="eleveId" value={eleveId} />
          <label className="flex flex-col gap-1">
            <span className="field-label">{t("champCommentaire")}</span>
            <textarea name="commentaire" rows={3} maxLength={LONGUEUR_MAX_COMMENTAIRE} defaultValue={rendu.commentaire} className="input" dir="auto" />
            <span className="text-xs text-ink-muted">{t("commentaireAide")}</span>
          </label>
          <div><button type="submit" className="btn-primary">{t("enregistrerCommentaire")}</button></div>
        </FormulaireAction>
        {rendu.rendueLe && (
          <FormulaireAction action={annoterRenduAction} confirmation={t("rouvrirConfirmer")}>
            <input type="hidden" name="ficheId" value={fiche.id} />
            <input type="hidden" name="eleveId" value={eleveId} />
            <input type="hidden" name="rouvrir" value="oui" />
            <button type="submit" className="btn-secondary">{t("rouvrir")}</button>
          </FormulaireAction>
        )}
      </fieldset>

      <RemplirFiche ficheId={fiche.id} source={fiche.source} html={fiche.html} pages={fiche.pages} zones={fiche.zones} valeursInitiales={rendu.valeurs} lecture correction={correction.parZone} />
    </div>
  );
}
