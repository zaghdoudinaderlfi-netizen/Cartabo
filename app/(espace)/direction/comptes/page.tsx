import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { ROLES_ETABLISSEMENT, estRoleEtablissement } from "@/lib/comptes-regles";
import { compterComptes, listerComptes } from "@/lib/comptes";
import { anneeCourante, listerClasses } from "@/lib/structure";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { isoler } from "@/i18n/config";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { ChampsIdentite, EtatCompte } from "@/components/comptes/champs-identite";
import { creerCompteAction } from "../comptes-actions";

export default async function ComptesPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, tr, { role: roleDemande }, decomptes, annee] = await Promise.all([
    getTranslations("comptes"),
    getTranslations("comptes.rolesPluriel"),
    searchParams,
    compterComptes(etablissementId),
    anneeCourante(etablissementId),
  ]);
  const role = estRoleEtablissement(roleDemande) ? roleDemande : "ENSEIGNANT";
  const [comptes, classes] = await Promise.all([
    listerComptes(etablissementId, role),
    role === "ELEVE" && annee ? listerClasses(etablissementId, annee.id) : [],
  ]);
  const nombre = (r: string) => decomptes.find((d) => d.role === r)?._count ?? 0;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
        <Link href="/direction/import" className="mt-2 inline-block text-sm font-semibold text-neon-cyan hover:underline">{t("versImports")} →</Link>
        <Link href="/direction/identifiants" className="ms-4 mt-2 inline-block text-sm font-semibold text-neon-cyan hover:underline">{t("versIdentifiants")} →</Link>
      </div>

      <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("titre")}>
        {ROLES_ETABLISSEMENT.map((r) => (
          <Link
            key={r}
            href={`/direction/comptes?role=${r}`}
            aria-current={r === role ? "page" : undefined}
            className={r === role ? "btn-primary" : "btn-secondary"}
          >
            {tr(r)} <span className="opacity-70">{nombre(r)}</span>
          </Link>
        ))}
      </nav>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{tr(role)}</h2>
        {comptes.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("aucun")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {comptes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                <Link href={`/direction/comptes/${c.id}`} className="font-semibold text-ink-primary hover:text-neon-cyan">
                  {formaterNomComplet(c)}
                </Link>
                <EtatCompte statut={c.statut} derniereConnexionLe={c.derniereConnexionLe} />
                <span className="ms-auto text-sm text-ink-secondary">
                  {role === "ELEVE" && (c.classe ? isoler(c.classe.nom) : t("sansClasse"))}
                  {role === "PARENT" && t("nbEnfants", { n: c._count.enfants })}
                </span>
                <code dir="ltr" className="basis-full text-xs text-ink-muted sm:basis-auto">{c.email ?? c.identifiant}</code>
              </li>
            ))}
          </ul>
        )}
      </section>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("nouveau", { role: tr(role) })}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t(role === "ELEVE" ? "nouveauAideEleve" : "nouveauAide")}</p>
          {role === "ELEVE" && classes.length === 0 ? (
            <p className="text-sm text-ink-muted">
              {t("aucuneClasse")}{" "}
              <Link href="/direction/classes" className="font-semibold text-neon-cyan underline">{t("versClasses")}</Link>
            </p>
          ) : (
            // `key` : changer d'onglet vide le formulaire et la liste des accès affichés.
            <FormulaireAction key={role} action={creerCompteAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="role" value={role} />
              <ChampsIdentite />
              {role === "ELEVE" && (
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="field-label">{t("champs.classe")}</span>
                  <select name="classeId" required className="input">
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{isoler(c.nom)}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="sm:col-span-2">
                <button type="submit" className="btn-primary">{t("creer")}</button>
              </div>
            </FormulaireAction>
          )}
        </section>
      </fieldset>
    </div>
  );
}
