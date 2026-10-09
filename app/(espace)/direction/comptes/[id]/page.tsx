import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { lireCompte, listerComptes } from "@/lib/comptes";
import { anneeCourante, listerClasses } from "@/lib/structure";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { isoler } from "@/i18n/config";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { ChampsIdentite, EtatCompte } from "@/components/comptes/champs-identite";
import {
  changerStatutAction,
  creerParentAction,
  delierParentAction,
  lierParentAction,
  modifierCompteAction,
  reinitialiserMdpAction,
  supprimerCompteAction,
} from "../../comptes-actions";

export default async function ComptePage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, tr, { id }] = await Promise.all([getTranslations("comptes"), getTranslations("roles"), params]);
  // Un compte d'un autre établissement est introuvable, comme un compte inexistant.
  const compte = await lireCompte(etablissementId, id);
  if (!compte) notFound();

  const estEleve = compte.role === "ELEVE";
  const estParent = compte.role === "PARENT";
  const soiMeme = compte.id === acces.id;
  const annee = estEleve ? await anneeCourante(etablissementId) : null;
  const [classes, parents, eleves] = await Promise.all([
    annee ? listerClasses(etablissementId, annee.id) : [],
    estEleve ? listerComptes(etablissementId, "PARENT") : [],
    estParent ? listerComptes(etablissementId, "ELEVE") : [],
  ]);
  const parentsLibres = parents.filter((p) => !compte.parents.some((l) => l.parent.id === p.id));
  const elevesLibres = eleves.filter((e) => !compte.enfants.some((l) => l.eleve.id === e.id));
  const nomComplet = formaterNomComplet(compte);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{nomComplet}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
          {[tr(compte.role), compte.classe && isoler(compte.classe.nom)].filter(Boolean).join(" · ")}
          <code dir="ltr" className="text-xs">{compte.email ?? compte.identifiant}</code>
          <EtatCompte statut={compte.statut} derniereConnexionLe={compte.derniereConnexionLe} />
        </p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-4">{t("fiche.identite")}</h2>
          <FormulaireAction action={modifierCompteAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={compte.id} />
            <ChampsIdentite valeurs={compte} />
            {estEleve && (
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="field-label">{t("champs.classe")}</span>
                <select name="classeId" required defaultValue={compte.classeId ?? ""} className="input">
                  {/* Classe d'une année passée : elle reste proposée tant qu'on ne la change pas. */}
                  {compte.classeId && !classes.some((c) => c.id === compte.classeId) && (
                    <option value={compte.classeId}>{isoler(compte.classe?.nom ?? "")}</option>
                  )}
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>{isoler(c.nom)}</option>
                  ))}
                </select>
              </label>
            )}
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary">{t("enregistrer")}</button>
            </div>
          </FormulaireAction>
        </section>

        {/* Parents d'un élève */}
        {estEleve && (
          <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
            <h2 className="section-title mb-1">{t("parents.titre")}</h2>
            <p className="mb-4 text-sm text-ink-secondary">{t("parents.intro")}</p>
            {compte.parents.length === 0 ? (
              <p className="mb-4 text-sm text-ink-muted">{t("parents.aucun")}</p>
            ) : (
              <ul className="mb-4 flex flex-col divide-y divide-space-border">
                {compte.parents.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-3 py-2">
                    <Link href={`/direction/comptes/${l.parent.id}`} className="flex-1 font-semibold text-ink-primary hover:text-neon-cyan">
                      {formaterNomComplet(l.parent)}
                      {l.lien && <span className="font-normal text-ink-secondary"> · {l.lien}</span>}
                    </Link>
                    <FormulaireAction action={delierParentAction}>
                      <input type="hidden" name="id" value={l.id} />
                      <button type="submit" className="btn-danger">{t("parents.delier")}</button>
                    </FormulaireAction>
                  </li>
                ))}
              </ul>
            )}

            {parentsLibres.length > 0 && (
              <>
                <h3 className="eyebrow mb-2">{t("parents.lierExistant")}</h3>
                <FormulaireAction action={lierParentAction} className="mb-6 grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
                  <input type="hidden" name="eleveId" value={compte.id} />
                  <select name="parentId" required aria-label={t("parents.titre")} className="input">
                    {parentsLibres.map((p) => (
                      <option key={p.id} value={p.id}>{formaterNomComplet(p)} — {p.email ?? p.identifiant}</option>
                    ))}
                  </select>
                  <input name="lien" maxLength={40} placeholder={t("parents.lienExemple")} aria-label={t("parents.lien")} className="input" dir="auto" />
                  <button type="submit" className="btn-secondary">{t("parents.lier")}</button>
                </FormulaireAction>
              </>
            )}

            <h3 className="eyebrow mb-2">{t("parents.nouveau")}</h3>
            <FormulaireAction action={creerParentAction} className="grid gap-3 sm:grid-cols-2">
              <input type="hidden" name="eleveId" value={compte.id} />
              <ChampsIdentite />
              <label className="flex flex-col gap-1 sm:col-span-2">
                <span className="field-label">{t("parents.lien")}</span>
                <input name="lien" maxLength={40} placeholder={t("parents.lienExemple")} className="input" dir="auto" />
              </label>
              <div className="sm:col-span-2">
                <button type="submit" className="btn-primary">{t("parents.creer")}</button>
              </div>
            </FormulaireAction>
          </section>
        )}

        {/* Enfants d'un parent */}
        {estParent && (
          <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
            <h2 className="section-title mb-1">{t("enfants.titre")}</h2>
            <p className="mb-4 text-sm text-ink-secondary">{t("enfants.intro")}</p>
            {compte.enfants.length === 0 ? (
              <p className="mb-4 text-sm text-ink-muted">{t("enfants.aucun")}</p>
            ) : (
              <ul className="mb-4 flex flex-col divide-y divide-space-border">
                {compte.enfants.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-3 py-2">
                    <Link href={`/direction/comptes/${l.eleve.id}`} className="flex-1 font-semibold text-ink-primary hover:text-neon-cyan">
                      {formaterNomComplet(l.eleve)}
                      <span className="font-normal text-ink-secondary">
                        {[l.eleve.classe && isoler(l.eleve.classe.nom), l.lien].filter(Boolean).map((x) => ` · ${x}`).join("")}
                      </span>
                    </Link>
                    <FormulaireAction action={delierParentAction}>
                      <input type="hidden" name="id" value={l.id} />
                      <button type="submit" className="btn-danger">{t("parents.delier")}</button>
                    </FormulaireAction>
                  </li>
                ))}
              </ul>
            )}
            {elevesLibres.length > 0 && (
              <FormulaireAction action={lierParentAction} className="grid gap-3 sm:grid-cols-[1fr_10rem_auto]">
                <input type="hidden" name="parentId" value={compte.id} />
                <select name="eleveId" required aria-label={t("enfants.titre")} className="input">
                  {elevesLibres.map((e) => (
                    <option key={e.id} value={e.id}>{formaterNomComplet(e)}{e.classe ? ` — ${isoler(e.classe.nom)}` : ""}</option>
                  ))}
                </select>
                <input name="lien" maxLength={40} placeholder={t("parents.lienExemple")} aria-label={t("parents.lien")} className="input" dir="auto" />
                <button type="submit" className="btn-secondary">{t("enfants.lier")}</button>
              </FormulaireAction>
            )}
          </section>
        )}

        {/* Accès au compte */}
        <section className="card animate-fade-in-up p-6 [animation-delay:120ms]">
          <h2 className="section-title mb-1">{t("fiche.acces")}</h2>
          {soiMeme ? (
            <p className="text-sm text-ink-secondary">
              {t("fiche.soiMeme")}{" "}
              <Link href="/profil" className="font-semibold text-neon-cyan underline">{t("fiche.versProfil")}</Link>
            </p>
          ) : (
            <div className="flex flex-col gap-4">
              <div>
                <p className="mb-2 text-sm text-ink-secondary">{t("fiche.reinitAide")}</p>
                <FormulaireAction
                  action={reinitialiserMdpAction}
                  confirmation={t("fiche.reinitConfirmer", { nom: nomComplet })}
                  className="flex flex-col items-start gap-3"
                >
                  <input type="hidden" name="id" value={compte.id} />
                  <button type="submit" className="btn-secondary">{t("fiche.reinit")}</button>
                </FormulaireAction>
              </div>
              <div className="border-t border-space-border pt-4">
                <p className="mb-2 text-sm text-ink-secondary">
                  {t(compte.statut === "ACTIF" ? "fiche.suspendreAide" : "fiche.reactiverAide")}
                </p>
                <FormulaireAction action={changerStatutAction}>
                  <input type="hidden" name="id" value={compte.id} />
                  <input type="hidden" name="statut" value={compte.statut === "ACTIF" ? "SUSPENDU" : "ACTIF"} />
                  <button type="submit" className={compte.statut === "ACTIF" ? "btn-danger" : "btn-secondary"}>
                    {t(compte.statut === "ACTIF" ? "fiche.suspendre" : "fiche.reactiver")}
                  </button>
                </FormulaireAction>
              </div>
              {!compte.derniereConnexionLe && (
                <div className="border-t border-space-border pt-4">
                  <p className="mb-2 text-sm text-ink-secondary">{t("fiche.supprimerAide")}</p>
                  <FormulaireAction action={supprimerCompteAction} confirmation={t("fiche.supprimerConfirmer", { nom: nomComplet })}>
                    <input type="hidden" name="id" value={compte.id} />
                    <input type="hidden" name="role" value={compte.role} />
                    <button type="submit" className="btn-danger">{t("fiche.supprimer")}</button>
                  </FormulaireAction>
                </div>
              )}
            </div>
          )}
        </section>
      </fieldset>
    </div>
  );
}
