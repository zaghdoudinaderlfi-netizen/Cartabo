import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { depotsDuCasier } from "@/lib/casier";
import { LONGUEUR_MAX_MESSAGE } from "@/lib/casier-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { ChampsCasier } from "@/components/casier-champs";
import { ListeFichiers, adresseFichierDepose } from "@/components/cours/liste-fichiers";
import { commenterDepotAction, enregistrerCasierAction, ouvrirCasierAction, supprimerCasierAction } from "../../../../../casier-actions";

/** Un casier de l'enseignant : ce que chaque élève a déposé, classe par classe. Un casier qui n'est pas le sien, ou d'une autre matière : introuvable. */
export default async function CasierEnseignantPage({ params }: { params: Promise<{ matiereId: string; casierId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, casierId }, t, langue] = await Promise.all([params, getTranslations("casier"), getLocale()]);
  const donnees = await depotsDuCasier(etablissementDe(acces), acces.id, casierId);
  if (!donnees || donnees.casier.matiere.id !== matiereId) notFound();
  const { casier, classes } = donnees;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`${adresseMatiere(casier.matiere.id)}/casier`} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retourListe", { matiere: nomLocalise(langue, casier.matiere) })}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="page-title" dir="auto">{casier.titre}</h1>
          <span className={casier.ouvert ? "badge-succes" : "badge-neutre"}>{t(casier.ouvert ? "casier.ouvertBadge" : "casier.fermeBadge")}</span>
        </div>
        {casier.pourLe && <p className="mt-1 text-sm text-ink-secondary">{t("casier.pourLe", { date: formaterDate(langue, casier.pourLe) })}</p>}
        {casier.consigne && <p className="mt-2 whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{casier.consigne}</p>}
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        {classes.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("depots.aucuneClasse")}</p>}
        {classes.map((classe) => (
          <section key={classe.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="section-title">{isoler(classe.nom)}</h2>
              <p className="text-sm text-ink-secondary">{t("depots.participation", { n: classe.eleves.filter((e) => e.depot).length, total: classe.eleves.length })}</p>
            </div>
            {classe.eleves.length === 0 && <p className="text-sm text-ink-secondary">{t("depots.aucunEleve")}</p>}
            <ul className="flex flex-col divide-y divide-space-border">
              {classe.eleves.map(({ eleve, depot }) => (
                <li key={eleve.id} className="flex flex-col gap-2 py-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="min-w-0 flex-1 basis-40 font-bold text-ink-primary">{nomCompletLocalise(langue, eleve)}</span>
                    {depot ? (
                      <>
                        {depot.enRetard && <span className="badge-attention">{t("depots.enRetard")}</span>}
                        <span className="badge-succes">{t("depots.depose")}</span>
                        {depot.deposeLe && <span className="text-xs text-ink-muted">{formaterDate(langue, depot.deposeLe)}</span>}
                      </>
                    ) : (
                      <span className="badge-neutre">{t("depots.rien")}</span>
                    )}
                  </div>
                  {depot && (
                    <>
                      {depot.message && <p className="whitespace-pre-wrap rounded-lg bg-sauge/60 p-2 text-sm text-ink-primary" dir="auto">{depot.message}</p>}
                      <ListeFichiers fichiers={depot.fichiers} adresse={adresseFichierDepose} />
                      <FormulaireAction action={commenterDepotAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="depotId" value={depot.id} />
                        <label className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
                          <span className="text-xs font-bold text-ink-secondary">{t("depots.champCommentaire")}</span>
                          <textarea name="commentaire" rows={2} maxLength={LONGUEUR_MAX_MESSAGE} defaultValue={depot.commentaire} className="input" dir="auto" />
                        </label>
                        <button type="submit" className="btn-secondary">{t("depots.enregistrer")}</button>
                      </FormulaireAction>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}

        <details className="card animate-fade-in-up p-5">
          <summary className="section-title cursor-pointer">{t("casier.reglages")}</summary>
          <FormulaireAction action={enregistrerCasierAction} className="mt-4 flex flex-col gap-3">
            <ChampsCasier matiereId={casier.matiere.id} classes={casier.toutesLesClasses} casier={casier} />
            <div><button type="submit" className="btn-secondary">{t("casier.enregistrer")}</button></div>
          </FormulaireAction>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-space-border pt-4">
            <FormulaireAction action={ouvrirCasierAction}>
              <input type="hidden" name="id" value={casier.id} />
              <input type="hidden" name="ouvert" value={casier.ouvert ? "non" : "oui"} />
              <button type="submit" className="btn-secondary">{t(casier.ouvert ? "casier.fermer" : "casier.rouvrir")}</button>
            </FormulaireAction>
            <FormulaireAction action={supprimerCasierAction} confirmation={t("casier.supprimerConfirmer", { titre: casier.titre })}>
              <input type="hidden" name="id" value={casier.id} />
              <input type="hidden" name="matiereId" value={casier.matiere.id} />
              <button type="submit" className="btn-danger">{t("casier.supprimer")}</button>
            </FormulaireAction>
          </div>
        </details>
      </fieldset>
    </div>
  );
}
