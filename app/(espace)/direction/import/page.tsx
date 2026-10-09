import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Download } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { compterComptes, connusPourEnseignants } from "@/lib/comptes";
import { MAX_LIGNES } from "@/lib/import-regles";
import { FormulaireAction, type ActionFormulaire } from "@/components/structure/formulaire-action";
import { importerElevesAction, importerEnseignantsAction, importerParentsAction } from "../import-actions";

// Les trois imports de la mise en route, dans l'ordre : les professeurs (avec
// leurs classes et matières), les élèves classe par classe, puis les parents.
export default async function ImportPage() {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);
  const [t, connus, decomptes] = await Promise.all([
    getTranslations("imports"),
    connusPourEnseignants(etablissementId),
    compterComptes(etablissementId),
  ]);
  const nombre = (role: string) => decomptes.find((d) => d.role === role)?._count ?? 0;
  const pret = connus.anneeCourante && connus.classes.length > 0;

  const blocs: { cle: "enseignants" | "eleves" | "parents"; action: ActionFormulaire; role: string; bloque: string | null }[] = [
    { cle: "enseignants", action: importerEnseignantsAction, role: "ENSEIGNANT", bloque: pret && connus.matieres.length > 0 ? null : t("prerequis.structure") },
    { cle: "eleves", action: importerElevesAction, role: "ELEVE", bloque: pret ? null : t("prerequis.classes") },
    { cle: "parents", action: importerParentsAction, role: "PARENT", bloque: nombre("ELEVE") > 0 ? null : t("prerequis.eleves") },
  ];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/direction/demarrage" className="link-muted text-sm">← {t("retour")}</Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        {blocs.map(({ cle, action, role, bloque }) => (
          <section key={cle} id={cle} className="card animate-fade-in-up scroll-mt-24 p-6">
            <h2 className="section-title mb-1">{t(`${cle}.titre`)}</h2>
            <p className="mb-1 text-sm text-ink-secondary">{t(`${cle}.intro`, { max: MAX_LIGNES[cle] })}</p>
            <p className="mb-4 text-xs text-ink-muted">{t("dejaCrees", { n: nombre(role) })}</p>

            <a href={`/api/modeles/${cle}`} download className="btn-secondary mb-4 inline-flex items-center gap-2">
              <Download className="h-4 w-4" />
              {t("modele")}
            </a>

            {bloque ? (
              <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-ink-primary">{bloque}</p>
            ) : (
              <FormulaireAction action={action} className="flex flex-col gap-3">
                {cle === "eleves" && (
                  <label className="flex flex-col gap-1">
                    <span className="field-label">{t("eleves.classe")}</span>
                    <select name="classeId" required className="input">
                      {connus.classes.map((c) => (
                        <option key={c.id} value={c.id}>{isoler(c.nom)}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("fichier")}</span>
                  <input type="file" name="fichier" required accept=".xlsx,.csv,.txt" className="input" />
                </label>
                <button type="submit" className="btn-primary self-start">{t(`${cle}.bouton`)}</button>
                <p className="text-xs text-ink-muted">{t("toutOuRien")}</p>
              </FormulaireAction>
            )}
          </section>
        ))}
      </fieldset>
    </div>
  );
}
