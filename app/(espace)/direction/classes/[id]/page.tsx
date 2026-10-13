import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { lireClasse, listerEnseignants, listerMatieres } from "@/lib/structure";
import { listerElevesDeLaClasse } from "@/lib/comptes";
import { MAX_LIGNES } from "@/lib/import-regles";
import { EtatCompte } from "@/components/comptes/champs-identite";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { ajouterEnseignementAction, renommerClasseAction, retirerEnseignementAction } from "../../structure-actions";
import { creerParentsManquantsAction, definirDelegueAction } from "../../comptes-actions";
import { importerElevesAction } from "../../import-actions";

export default async function ClassePage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, tc, langue, { id }] = await Promise.all([
    getTranslations("structure"),
    getTranslations("comptes"),
    getLocale(),
    params,
  ]);
  // Une classe d'un autre établissement est introuvable, comme une classe inexistante.
  const classe = await lireClasse(etablissementId, id);
  if (!classe) notFound();

  const [matieres, enseignants, eleves] = await Promise.all([
    listerMatieres(etablissementId),
    listerEnseignants(etablissementId),
    listerElevesDeLaClasse(etablissementId, classe.id),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{isoler(classe.nom)}</h1>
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
        {/* Élèves */}
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-4">{tc("classe.eleves", { n: eleves.length })}</h2>
          {eleves.length === 0 ? (
            <p className="mb-4 text-sm text-ink-muted">{tc("classe.aucunEleve")}</p>
          ) : (
            <ul className="mb-4 flex flex-col divide-y divide-space-border">
              {eleves.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-2">
                  <Link href={`/direction/comptes/${e.id}`} className="font-semibold text-ink-primary hover:text-neon-cyan">
                    {formaterNomComplet(e)}
                  </Link>
                  {e.delegue && <span className="rounded bg-vert px-1.5 py-0.5 text-[11px] font-bold leading-none text-accent-fg">{tc("classe.delegue")}</span>}
                  <EtatCompte statut={e.statut} derniereConnexionLe={e.derniereConnexionLe} />
                  <code dir="ltr" className="ms-auto text-xs text-ink-muted">{e.email ?? e.identifiant}</code>
                  <FormulaireAction action={definirDelegueAction}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="delegue" value={e.delegue ? "0" : "1"} />
                    <button type="submit" className="link-muted text-xs">{tc(e.delegue ? "classe.retirerDelegue" : "classe.nommerDelegue")}</button>
                  </FormulaireAction>
                </li>
              ))}
            </ul>
          )}

          <h3 className="eyebrow mb-1 mt-6">{tc("import.titre")}</h3>
          <p className="mb-3 text-sm text-ink-secondary">{tc("import.intro", { max: MAX_LIGNES.eleves })}</p>
          <a href="/api/modeles/eleves" download className="btn-secondary mb-3 inline-flex">{tc("import.modele")}</a>
          <FormulaireAction action={importerElevesAction} className="flex flex-col gap-3">
            <input type="hidden" name="classeId" value={classe.id} />
            <label className="flex flex-col gap-1">
              <span className="field-label">{tc("import.fichier")}</span>
              <input type="file" name="fichier" accept=".csv,.txt,.xlsx" className="input" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{tc("import.texte")}</span>
              <textarea name="texte" rows={5} placeholder={tc("import.exemple")} className="input font-mono" dir="auto" />
            </label>
            <button type="submit" className="btn-primary self-start">{tc("import.bouton")}</button>
          </FormulaireAction>

          <h3 className="eyebrow mb-1 mt-6">{tc("parentsManquants.titre")}</h3>
          <p className="mb-3 text-sm text-ink-secondary">{tc("parentsManquants.intro")}</p>
          <FormulaireAction action={creerParentsManquantsAction} confirmation={tc("parentsManquants.confirmation")} className="flex flex-col gap-3">
            <input type="hidden" name="classeId" value={classe.id} />
            <button type="submit" className="btn-secondary self-start">{tc("parentsManquants.bouton")}</button>
          </FormulaireAction>
        </section>

        {/* Nom de la classe */}
        <section className="card animate-fade-in-up p-6 [animation-delay:120ms]">
          <h2 className="section-title mb-4">{t("classes.renommer")}</h2>
          <FormulaireAction action={renommerClasseAction} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={classe.id} />
            <label className="flex flex-1 flex-col gap-1">
              <span className="field-label">{t("classes.nom")}</span>
              <input name="nom" required maxLength={80} defaultValue={classe.nom} className="input" dir="auto" />
            </label>
            <button type="submit" className="btn-secondary">{t("enregistrer")}</button>
          </FormulaireAction>
        </section>
      </fieldset>
    </div>
  );
}
