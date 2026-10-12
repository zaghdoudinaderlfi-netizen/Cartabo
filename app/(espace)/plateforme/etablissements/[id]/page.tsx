import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { LONGUEUR_ADRESSE, PAGE_ECOLE } from "@/lib/adresse-regles";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { exigerRole } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { lireEtablissementPlateforme } from "@/lib/plateforme";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { EtatCompte } from "@/components/comptes/champs-identite";
import { ChampsAbonnement, ChampsFiche, EtatAbonnement } from "@/components/plateforme/abonnement";
import { LignesJournal } from "@/components/plateforme/journal";
import {
  ajouterDirectionAction,
  modifierEtablissementAction,
  reactiverEtablissementAction,
  reglerAbonnementAction,
  reglerAdresseAction,
  reinitialiserDirectionAction,
  statutDirectionAction,
  suspendreEtablissementAction,
} from "../../actions";

export default async function EtablissementAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerRole("SUPER_ADMIN");

  const [t, tp, tc, tt, langue, { id }] = await Promise.all([
    getTranslations("admin"),
    getTranslations("plateforme"),
    getTranslations("comptes"),
    getTranslations("types"),
    getLocale(),
    params,
  ]);
  const etablissement = await lireEtablissementPlateforme(acces.id, id);
  if (!etablissement) notFound();
  const hote = (await headers()).get("host") ?? "";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/plateforme/etablissements" className="link-muted text-sm">← {t("titre")}</Link>
        <h1 className="page-title mt-1 flex flex-wrap items-center gap-3">
          {etablissement.logoUrl && <img src={etablissement.logoUrl} alt="" className="h-10 w-10 rounded-lg object-contain" />}
          {nomLocalise(langue, etablissement)}
          {etablissement.estDemo ? <span className="text-xs font-bold text-neon-cyan">{t("demo")}</span> : <EtatAbonnement etat={etablissement.etat} />}
        </h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {tt(etablissement.type)} · {etablissement.ville} · {t("creeLe", { date: formaterDate(langue, etablissement.createdAt) })}
        </p>
        <p className="text-xs text-ink-muted">
          {tp("abonnement.elevesActifs", { n: etablissement.eleves })}
          {etablissement.nbElevesPrevu ? ` / ${etablissement.nbElevesPrevu}` : ""} · {t("nbClasses", { n: etablissement.classes })}
        </p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        {/* Abonnement */}
        {!etablissement.estDemo && (
          <section className="card animate-fade-in-up p-6">
            <h2 className="section-title mb-1">{tp("abonnement.titre")}</h2>
            <p className="mb-4 text-sm text-ink-secondary">
              {etablissement.etat === "SUSPENDU" || etablissement.etat === "EXPIRE"
                ? tp("abonnement.ferme")
                : etablissement.jours === null
                  ? tp("abonnement.sansEcheance")
                  : tp("abonnement.joursRestants", { n: etablissement.jours })}
            </p>
            {/* La clé remonte le formulaire quand l'abonnement change ailleurs (suspension, réactivation). */}
            <FormulaireAction
              key={`${etablissement.abonnementStatut}-${etablissement.abonnementFinLe?.getTime() ?? ""}`}
              action={reglerAbonnementAction}
              className="grid gap-3 sm:grid-cols-2"
            >
              <input type="hidden" name="id" value={etablissement.id} />
              <ChampsAbonnement valeurs={etablissement} />
              <div className="sm:col-span-2">
                <button type="submit" className="btn-primary">{tp("enregistrer")}</button>
              </div>
            </FormulaireAction>
            <div className="mt-4 border-t border-space-border pt-4">
              {etablissement.etat === "SUSPENDU" || etablissement.etat === "EXPIRE" ? (
                <FormulaireAction action={reactiverEtablissementAction} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="id" value={etablissement.id} />
                  <button type="submit" className="btn-secondary">{tp("abonnement.reactiver")}</button>
                  <span className="text-xs text-ink-muted">{tp("abonnement.reactiverAide")}</span>
                </FormulaireAction>
              ) : (
                <FormulaireAction
                  action={suspendreEtablissementAction}
                  confirmation={tp("abonnement.suspendreConfirmer", { nom: etablissement.nom })}
                  className="flex flex-wrap items-center gap-3"
                >
                  <input type="hidden" name="id" value={etablissement.id} />
                  <button type="submit" className="btn-danger">{tp("abonnement.suspendre")}</button>
                  <span className="text-xs text-ink-muted">{tp("abonnement.suspendreAide")}</span>
                </FormulaireAction>
              )}
            </div>
          </section>
        )}

        {/* Page de connexion propre à l'établissement */}
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{tp("adresse.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{tp("adresse.intro")}</p>
          <FormulaireAction action={reglerAdresseAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={etablissement.id} />
            <label className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
              <span className="field-label">{tp("adresse.champ")}</span>
              <span className="flex items-center gap-1" dir="ltr">
                <span className="shrink-0 text-sm text-ink-muted">{hote}{PAGE_ECOLE}/</span>
                <input name="adresse" defaultValue={etablissement.adresse ?? ""} maxLength={LONGUEUR_ADRESSE.max} placeholder="lycee-les-jasmins" className="input min-w-0 flex-1" autoCapitalize="none" spellCheck={false} />
              </span>
            </label>
            <button type="submit" className="btn-secondary">{tp("enregistrer")}</button>
          </FormulaireAction>
          <p className="mt-3 text-xs text-ink-muted">{tp("adresse.aide")}</p>
          {etablissement.adresse && (
            <p className="mt-3 text-sm">
              <a href={`${PAGE_ECOLE}/${etablissement.adresse}`} target="_blank" rel="noopener noreferrer" className="font-bold text-vert hover:underline" dir="ltr">{hote}{PAGE_ECOLE}/{etablissement.adresse}</a>
            </p>
          )}
        </section>

        {/* Fiche */}
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-4">{tp("fiche.titre")}</h2>
          <FormulaireAction action={modifierEtablissementAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={etablissement.id} />
            <ChampsFiche valeurs={etablissement} />
            <div className="sm:col-span-2">
              <button type="submit" className="btn-secondary">{tp("enregistrer")}</button>
            </div>
          </FormulaireAction>
        </section>

        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{t("comptesDirection")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("comptesDirectionIntro")}</p>
          {etablissement.utilisateurs.length === 0 && <p className="text-sm text-ink-muted">{t("aucuneDirection")}</p>}
          <ul className="flex flex-col divide-y divide-space-border">
            {etablissement.utilisateurs.map((u) => (
              <li key={u.id} className="flex flex-col gap-2 py-3">
                <p className="flex flex-wrap items-center gap-2 text-sm text-ink-primary">
                  <span className="font-semibold">{formaterNomComplet(u)}</span>
                  <code dir="ltr" className="text-xs text-ink-muted">{u.email ?? u.identifiant}</code>
                  <EtatCompte statut={u.statut} derniereConnexionLe={u.derniereConnexionLe} />
                </p>
                <div className="flex flex-wrap items-start gap-2">
                  <FormulaireAction
                    action={reinitialiserDirectionAction}
                    confirmation={tc("fiche.reinitConfirmer", { nom: formaterNomComplet(u) })}
                    className="flex flex-1 flex-col items-start gap-2"
                  >
                    <input type="hidden" name="etablissementId" value={etablissement.id} />
                    <input type="hidden" name="id" value={u.id} />
                    <button type="submit" className="btn-secondary">{tc("fiche.reinit")}</button>
                  </FormulaireAction>
                  <FormulaireAction action={statutDirectionAction}>
                    <input type="hidden" name="etablissementId" value={etablissement.id} />
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="statut" value={u.statut === "ACTIF" ? "SUSPENDU" : "ACTIF"} />
                    <button type="submit" className={u.statut === "ACTIF" ? "btn-danger" : "btn-secondary"}>
                      {tc(u.statut === "ACTIF" ? "fiche.suspendre" : "fiche.reactiver")}
                    </button>
                  </FormulaireAction>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-4">{t("ajouterDirection")}</h2>
          <FormulaireAction action={ajouterDirectionAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="etablissementId" value={etablissement.id} />
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("prenomDirection")}</span>
              <input name="prenom" maxLength={80} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("nomDirection")}</span>
              <input name="nom" required maxLength={80} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="field-label">{t("email")}</span>
              <input name="email" type="email" required autoComplete="off" className="input" dir="ltr" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary">{t("ajouterDirection")}</button>
            </div>
          </FormulaireAction>
        </section>
      </fieldset>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{tp("journal.titre")}</h2>
        <LignesJournal lignes={etablissement.journal} langue={langue} />
      </section>
    </div>
  );
}
