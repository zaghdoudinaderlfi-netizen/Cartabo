import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { casierPourLEleve } from "@/lib/casier";
import { FICHIERS_MAX_DEPOT, LONGUEUR_MAX_MESSAGE } from "@/lib/casier-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { EnvoiFichier } from "@/components/cours/envoi-fichier";
import { ListeFichiers, adresseFichierDepose } from "@/components/cours/liste-fichiers";
import { enregistrerMessageAction, supprimerFichierDepotAction } from "../../../casier-actions";

/** Un casier où l'élève dépose son travail. Le casier d'une autre classe : introuvable. */
export default async function CasierDeLElevePage({ params }: { params: Promise<{ casierId: string }> }) {
  const acces = await exigerRole("ELEVE");
  const [{ casierId }, t, tf, langue] = await Promise.all([params, getTranslations("casier.eleve"), getTranslations("cours.fichiers"), getLocale()]);
  const casier = await casierPourLEleve(etablissementDe(acces), acces.id, casierId);
  if (!casier) notFound();
  const modifiable = casier.ouvert && !acces.isDemo;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/eleve/casier" className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retour")}
        </Link>
        <p className="eyebrow mt-3">{nomLocalise(langue, casier.matiere)}</p>
        <h1 className="page-title mt-1" dir="auto">{casier.titre}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {t("par", { nom: nomCompletLocalise(langue, casier.enseignant) })}
          {casier.pourLe && <> · {t("pourLe", { date: formaterDate(langue, casier.pourLe) })}</>}
        </p>
        {casier.consigne && <p className="mt-3 whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{casier.consigne}</p>}
      </div>

      {casier.commentaire && (
        <section className="card animate-fade-in-up p-5" role="status">
          <p className="eyebrow mb-1">{t("motDuProf")}</p>
          <p className="whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{casier.commentaire}</p>
        </section>
      )}

      <section className="card animate-fade-in-up flex flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="section-title flex-1">{t("monDepot")}</h2>
          {casier.enRetard && <span className="badge-attention">{t("enRetard")}</span>}
          {!casier.ouvert && <span className="badge-neutre">{t("ferme")}</span>}
        </div>
        {casier.fichiers.length === 0 && <p className="text-sm text-ink-secondary">{t(casier.ouvert ? "rienDepose" : "rienDeposeFerme")}</p>}
        <ListeFichiers
          fichiers={casier.fichiers}
          adresse={adresseFichierDepose}
          action={
            modifiable
              ? (f) => (
                  <FormulaireAction action={supprimerFichierDepotAction} confirmation={tf("supprimerConfirmer", { nom: f.nom })}>
                    <input type="hidden" name="id" value={f.id} />
                    <button type="submit" className="btn-danger">{tf("supprimer")}</button>
                  </FormulaireAction>
                )
              : undefined
          }
        />
        {modifiable && (casier.fichiers.length >= FICHIERS_MAX_DEPOT ? <p className="text-xs text-ink-muted">{tf("plein", { n: FICHIERS_MAX_DEPOT })}</p> : <EnvoiFichier casierId={casier.id} />)}
        {acces.isDemo && <p className="text-xs text-ink-muted">{t("demo")}</p>}
        {casier.ouvert && <p className="text-xs text-ink-muted">{t("aide", { n: FICHIERS_MAX_DEPOT })}</p>}
      </section>

      {(casier.ouvert || casier.message) && (
        <section className="card animate-fade-in-up p-5">
          <fieldset disabled={!modifiable} className="contents">
            <FormulaireAction action={enregistrerMessageAction} className="flex flex-col gap-2">
              <input type="hidden" name="casierId" value={casier.id} />
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("champMessage")}</span>
                <textarea name="message" rows={3} maxLength={LONGUEUR_MAX_MESSAGE} defaultValue={casier.message} className="input" dir="auto" />
              </label>
              {modifiable && <div><button type="submit" className="btn-secondary">{t("enregistrerMessage")}</button></div>}
            </FormulaireAction>
          </fieldset>
        </section>
      )}
    </div>
  );
}
