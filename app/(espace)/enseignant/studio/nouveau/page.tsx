import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { FilePlus2, Files, FileUp, LayoutTemplate } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { bibliotheque, matieresEtNiveaux, modelesDisponibles } from "@/lib/studio/cours";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { MODELES } from "@/lib/studio/modeles";
import { TITRE_MAX } from "@/lib/studio/regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { conversionsRestantesAujourdhui, iaDisponible } from "@/lib/studio/import-ia";
import { outilsAvancesOuverts } from "@/lib/tableau-de-bord";
import { ImporterDocuments } from "@/components/studio/importer-documents";
import { creerCoursAction, dupliquerCoursAction } from "../actions";

// La conversion par l'IA (action de cette page) peut prendre quelques minutes.
export const maxDuration = 300;

/** Nouveau cours : quatre grands choix — cours vide, à partir d'un modèle, en dupliquant un cours, ou en important ses documents (mode simple ou conversion par l'IA). */
export default async function NouveauCoursPage({ searchParams }: { searchParams: Promise<{ depuis?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const [t, langue, { depuis }, { matieres, niveaux }, cours] = await Promise.all([getTranslations("studio"), getLocale(), searchParams, matieresEtNiveaux(etablissementId, acces.id), bibliotheque(etablissementId, acces.id)]);
  if (!cours) notFound();
  const modeles = depuis === "modele" ? await modelesDisponibles(etablissementId, acces.id) : [];
  // « ia » : ancienne adresse de « Convertir avec l'IA », devenue « Importer mes documents ».
  const choix = depuis === "modele" || depuis === "copie" ? depuis : depuis === "importer" || depuis === "ia" ? "importer" : "vide";

  const CHOIX = [
    { cle: "vide", icone: FilePlus2 },
    { cle: "modele", icone: LayoutTemplate },
    { cle: "copie", icone: Files },
    { cle: "importer", icone: FileUp },
  ] as const;

  const champsCommuns = (
    <>
      <label className="flex flex-col gap-1 sm:col-span-2">
        <span className="field-label">{t("nouveau.titre")}</span>
        <input name="titre" required maxLength={TITRE_MAX} placeholder={t("nouveau.titreExemple")} className="input min-h-11" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("nouveau.matiere")}</span>
        <select name="matiereId" required className="input min-h-11">
          {matieres.map((m) => <option key={m.id} value={m.id}>{nomLocalise(langue, m)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("nouveau.niveau")}</span>
        <select name="niveauId" className="input min-h-11">
          <option value="">{t("nouveau.tousNiveaux")}</option>
          {niveaux.map((n) => <option key={n.id} value={n.id}>{nomLocalise(langue, n)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("langueDuCours")}</span>
        <select name="langue" defaultValue={langue === "ar" ? "AR" : "FR"} className="input min-h-11">
          <option value="FR">Français</option>
          <option value="AR">العربية</option>
        </select>
      </label>
    </>
  );

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/enseignant/studio" className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("bibliotheque.titre")}
        </Link>
        <h1 className="page-title mt-1">{t("nouveau.titrePage")}</h1>
      </div>

      <nav className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label={t("nouveau.titrePage")}>
        {CHOIX.map(({ cle, icone: Icone }) => (
          <Link key={cle} href={`/enseignant/studio/nouveau?depuis=${cle}`} aria-current={choix === cle ? "page" : undefined} className={`card flex min-h-32 flex-col items-center justify-center gap-2 p-5 text-center transition-colors ${choix === cle ? "border-2 border-vert bg-sauge/40" : "hover:border-vert/50"}`}>
            <Icone className="h-9 w-9 text-vert" aria-hidden />
            <span className="font-heading text-lg font-extrabold text-ink-primary">{t(`nouveau.choix.${cle}.titre`)}</span>
            <span className="text-sm text-ink-secondary">{t(`nouveau.choix.${cle}.texte`)}</span>
          </Link>
        ))}
      </nav>

      {matieres.length === 0 ? (
        <p className="card p-6 text-sm text-ink-secondary">{t("nouveau.aucuneMatiere")}</p>
      ) : (
        <fieldset disabled={acces.isDemo} className="contents">
          {choix === "importer" ? (
            <section className="card p-6">
              <h2 className="section-title mb-1">{t("nouveau.choix.importer.titre")}</h2>
              <p className="mb-4 text-sm text-ink-secondary">{t("importer.intro")}</p>
              <ImporterDocuments
                langueParDefaut={langue === "ar" ? "AR" : "FR"}
                matieres={matieres.map((m) => ({ id: m.id, nom: nomLocalise(langue, m) }))}
                niveaux={niveaux.map((n) => ({ id: n.id, nom: nomLocalise(langue, n) }))}
                ia={{ offre: await outilsAvancesOuverts(etablissementId), disponible: iaDisponible(), restantes: iaDisponible() ? await conversionsRestantesAujourdhui(etablissementId, acces.id) : 0 }}
              />
            </section>
          ) : choix === "copie" ? (
            <section className="card p-6">
              <h2 className="section-title mb-4">{t("nouveau.choix.copie.titre")}</h2>
              {cours.length === 0 ? (
                <p className="text-sm text-ink-muted">{t("bibliotheque.vide")}</p>
              ) : (
                <ul className="flex flex-col divide-y divide-space-border">
                  {cours.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="min-w-0 flex-1 font-semibold text-ink-primary" dir="auto">{c.titre}</span>
                      <span className="text-xs text-ink-muted">{nomLocalise(langue, c.matiere)}</span>
                      <FormulaireAction action={dupliquerCoursAction}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="ouvrir" value="1" />
                        <button type="submit" className="btn-secondary min-h-11">{t("bibliotheque.dupliquer")}</button>
                      </FormulaireAction>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : (
            <section className="card p-6">
              <h2 className="section-title mb-4">{t(`nouveau.choix.${choix}.titre`)}</h2>
              <FormulaireAction action={creerCoursAction} className="grid gap-4 sm:grid-cols-2">
                {choix === "modele" && (
                  <fieldset className="flex flex-col gap-2 sm:col-span-2">
                    <legend className="field-label mb-1">{t("nouveau.modele")}</legend>
                    {MODELES.map((m, i) => (
                      <label key={m} className="flex min-h-11 items-start gap-3 rounded-xl border border-space-border p-3 has-[:checked]:border-vert has-[:checked]:bg-sauge/40">
                        <input type="radio" name="modele" value={m} defaultChecked={i === 0} required className="mt-1 h-4 w-4" />
                        <span>
                          <span className="block font-semibold text-ink-primary">{t(`modeles.${m}.nom`)}</span>
                          <span className="block text-sm text-ink-secondary">{t(`modeles.${m}.description`)}</span>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}
                {champsCommuns}
                <div className="flex items-end">
                  <button type="submit" className="btn-primary min-h-11">{t("nouveau.creer")}</button>
                </div>
              </FormulaireAction>
              {choix === "modele" && modeles.length > 0 && (
                <div className="mt-6 flex flex-col gap-2 border-t border-space-border pt-5">
                  <h3 className="font-bold text-ink-primary">{t("nouveau.modelesEtablissement")}</h3>
                  <p className="text-xs text-ink-muted">{t("nouveau.modelesEtablissementAide")}</p>
                  <ul className="flex flex-col divide-y divide-space-border">
                    {modeles.map((m) => (
                      <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink-primary" dir="auto">{langue === "ar" && m.titreAr ? m.titreAr : m.titre}</span>
                          <span className="block text-xs text-ink-muted">{[nomLocalise(langue, m.matiere), m.niveau && nomLocalise(langue, m.niveau), m.enseignantId === acces.id ? t("nouveau.monModele") : nomCompletLocalise(langue, m.enseignant)].filter(Boolean).join(" · ")}</span>
                        </span>
                        <FormulaireAction action={dupliquerCoursAction}>
                          <input type="hidden" name="id" value={m.id} />
                          <input type="hidden" name="ouvrir" value="1" />
                          <button type="submit" className="btn-secondary min-h-11">{t("nouveau.utiliserModele")}</button>
                        </FormulaireAction>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </fieldset>
      )}
    </div>
  );
}
