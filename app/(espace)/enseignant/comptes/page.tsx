import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { listerElevesDeLEnseignant } from "@/lib/comptes";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { EtatCompte } from "@/components/comptes/champs-identite";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { reinitialiserParEnseignantAction } from "../comptes-actions";

// Mots de passe oubliés : l'enseignant en redonne un aux élèves de ses
// classes. Les parents relèvent de la vie scolaire, le personnel de la direction.
export default async function ComptesEnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const [t, tc, classes] = await Promise.all([
    getTranslations("comptes.enseignant"),
    getTranslations("comptes"),
    listerElevesDeLEnseignant(etablissementDe(acces), acces.id),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        {classes.length === 0 && <p className="card animate-fade-in-up p-6 text-sm text-ink-muted">{t("aucun")}</p>}
        {classes.map((classe) => (
          <section key={classe.id} className="card animate-fade-in-up p-6">
            <h2 className="section-title mb-2">{isoler(classe.nom)}</h2>
            {classe.eleves.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("aucunEleve")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-space-border">
                {classe.eleves.map((u) => (
                  <li key={u.id} className="flex flex-col gap-2 py-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm text-ink-primary">
                      <span className="font-semibold">{formaterNomComplet(u)}</span>
                      <EtatCompte statut={u.statut} derniereConnexionLe={u.derniereConnexionLe} />
                      <code dir="ltr" className="ms-auto text-xs text-ink-muted">{u.email ?? u.identifiant}</code>
                    </p>
                    <FormulaireAction
                      action={reinitialiserParEnseignantAction}
                      confirmation={tc("fiche.reinitConfirmer", { nom: formaterNomComplet(u) })}
                      className="flex flex-col items-start gap-2"
                    >
                      <input type="hidden" name="id" value={u.id} />
                      <button type="submit" className="btn-secondary">{tc("fiche.reinit")}</button>
                    </FormulaireAction>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </fieldset>
    </div>
  );
}
