import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { elevesEtAmenagements } from "@/lib/amenagements";
import { TYPES_AMENAGEMENT } from "@/lib/amenagements-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { reglerAmenagementsAction } from "../amenagements-actions";

// Aménagements : l'enseignant valide, pour un élève de ses classes, ce à quoi
// il a droit. Tous les enseignants de la classe le voient ensuite.
export default async function AmenagementsPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const [t, langue, classes] = await Promise.all([getTranslations("amenagements"), getLocale(), elevesEtAmenagements(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <p className="card animate-fade-in-up p-4 text-sm text-ink-secondary">{t("pourTous")}</p>

      <fieldset disabled={acces.isDemo} className="contents">
        {classes.length === 0 && <p className="card p-6 text-sm text-ink-muted">{t("aucuneClasse")}</p>}
        {classes.map((classe) => (
          <section key={classe.id} className="card animate-fade-in-up p-6">
            <h2 className="section-title mb-2">{isoler(classe.nom)}</h2>
            {classe.eleves.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("aucunEleve")}</p>
            ) : (
              <ul className="flex flex-col divide-y divide-space-border">
                {classe.eleves.map((e) => {
                  const actuels = new Map(e.amenagements.map((a) => [a.type, a.validePar]));
                  return (
                    <li key={e.id} className="py-3">
                      <details open={actuels.size > 0}>
                        <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                          <span className="font-semibold text-ink-primary">{nomCompletLocalise(langue, e)}</span>
                          {[...actuels.keys()].map((type) => (
                            <span key={type} className="rounded-full bg-mod-notes-fond px-2 py-0.5 text-xs font-bold text-mod-notes">{t(`types.${type as (typeof TYPES_AMENAGEMENT)[number]}.court`)}</span>
                          ))}
                          <span className="ms-auto text-xs font-semibold text-vert">{t(actuels.size > 0 ? "modifier" : "ajouter")}</span>
                        </summary>
                        <FormulaireAction action={reglerAmenagementsAction} className="mt-3 flex flex-col gap-2">
                          <input type="hidden" name="eleveId" value={e.id} />
                          {TYPES_AMENAGEMENT.map((type) => {
                            const par = actuels.get(type);
                            return (
                              <label key={type} className="flex cursor-pointer items-start gap-3 rounded-lg border border-space-border p-3 text-sm has-[:checked]:border-vert/60 has-[:checked]:bg-sauge/40">
                                <input type="checkbox" name="types" value={type} defaultChecked={actuels.has(type)} className="mt-0.5" />
                                <span>
                                  <span className="font-semibold text-ink-primary">{t(`types.${type}.titre`)}</span>
                                  <span className="block text-ink-secondary">{t(`types.${type}.texte`)}</span>
                                  {par && <span className="block text-xs text-ink-muted">{t("validePar", { nom: nomCompletLocalise(langue, par) })}</span>}
                                </span>
                              </label>
                            );
                          })}
                          <button type="submit" className="btn-primary w-fit">{t("valider")}</button>
                        </FormulaireAction>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </fieldset>
    </div>
  );
}
