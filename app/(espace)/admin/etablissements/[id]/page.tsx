import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { lireEtablissementAdmin } from "@/lib/etablissements";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { EtatCompte } from "@/components/comptes/champs-identite";
import { ajouterDirectionAction, reinitialiserDirectionAction, statutDirectionAction } from "../actions";

export default async function EtablissementAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerRole("SUPER_ADMIN");

  const [t, tc, tt, langue, { id }] = await Promise.all([
    getTranslations("admin"),
    getTranslations("comptes"),
    getTranslations("types"),
    getLocale(),
    params,
  ]);
  const etablissement = await lireEtablissementAdmin(id);
  if (!etablissement) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{nomLocalise(langue, etablissement)}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {tt(etablissement.type)} · {etablissement.ville}
        </p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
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
    </div>
  );
}
