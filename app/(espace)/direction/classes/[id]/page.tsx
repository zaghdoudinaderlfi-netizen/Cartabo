import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { lireClasse, listerEnseignants, listerMatieres } from "@/lib/structure";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { ajouterEnseignementAction, retirerEnseignementAction } from "../../structure-actions";

export default async function ClassePage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, langue, { id }] = await Promise.all([getTranslations("structure"), getLocale(), params]);
  // Une classe d'un autre établissement est introuvable, comme une classe inexistante.
  const classe = await lireClasse(etablissementId, id);
  if (!classe) notFound();

  const [matieres, enseignants] = await Promise.all([listerMatieres(etablissementId), listerEnseignants(etablissementId)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{classe.nom}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {[nomLocalise(langue, classe.niveau), classe.section && nomLocalise(langue, classe.section)].filter(Boolean).join(" · ")}
          {" · "}
          <span dir="ltr">{classe.anneeScolaire.libelle}</span>
          {" · "}
          {t("classes.nbEleves", { n: classe._count.eleves })}
        </p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{t("enseignements.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("enseignements.intro")}</p>

          {classe.enseignements.length === 0 ? (
            <p className="mb-4 text-sm text-ink-muted">{t("enseignements.aucun")}</p>
          ) : (
            <ul className="mb-4 flex flex-col divide-y divide-space-border">
              {classe.enseignements.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="flex-1 text-sm text-ink-primary">
                    <span className="font-semibold">{nomLocalise(langue, e.matiere)}</span>
                    {" · "}
                    {formaterNomComplet(e.enseignant)}
                  </span>
                  <FormulaireAction action={retirerEnseignementAction}>
                    <input type="hidden" name="id" value={e.id} />
                    <button type="submit" className="btn-danger">{t("enseignements.retirer")}</button>
                  </FormulaireAction>
                </li>
              ))}
            </ul>
          )}

          {matieres.length === 0 || enseignants.length === 0 ? (
            <p className="text-sm text-ink-muted">
              {t(matieres.length === 0 ? "enseignements.aucuneMatiere" : "enseignements.aucunEnseignant")}
            </p>
          ) : (
            <FormulaireAction action={ajouterEnseignementAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <input type="hidden" name="classeId" value={classe.id} />
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("enseignements.matiere")}</span>
                <select name="matiereId" required className="input">
                  {matieres.map((m) => (
                    <option key={m.id} value={m.id}>{nomLocalise(langue, m)}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("enseignements.enseignant")}</span>
                <select name="enseignantId" required className="input">
                  {enseignants.map((e) => (
                    <option key={e.id} value={e.id}>{formaterNomComplet(e)}</option>
                  ))}
                </select>
              </label>
              <div className="flex items-end">
                <button type="submit" className="btn-primary">{t("enseignements.ajouter")}</button>
              </div>
            </FormulaireAction>
          )}
        </section>
      </fieldset>
    </div>
  );
}
