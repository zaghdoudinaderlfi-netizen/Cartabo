import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { listerPourVieScolaire } from "@/lib/comptes";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { EtatCompte } from "@/components/comptes/champs-identite";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { reinitialiserParVieScolaireAction } from "../comptes-actions";

// Mots de passe oubliés : la vie scolaire en redonne un aux élèves et aux
// parents, avec une fiche à imprimer. Les autres comptes relèvent de la direction.
export default async function ComptesVieScolairePage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const acces = await exigerRole("VIE_SCOLAIRE");
  const { role: demande } = await searchParams;
  const role = demande === "PARENT" ? "PARENT" : "ELEVE";

  const [t, tc, tr, comptes] = await Promise.all([
    getTranslations("comptes.vieScolaire"),
    getTranslations("comptes"),
    getTranslations("comptes.rolesPluriel"),
    listerPourVieScolaire(etablissementDe(acces), role),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <nav className="flex flex-wrap gap-2" aria-label={t("titre")}>
        {(["ELEVE", "PARENT"] as const).map((r) => (
          <Link key={r} href={`/vie-scolaire/comptes?role=${r}`} aria-current={r === role ? "page" : undefined} className={r === role ? "btn-primary" : "btn-secondary"}>
            {tr(r)}
          </Link>
        ))}
      </nav>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          {comptes.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("aucun")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-space-border">
              {comptes.map((u) => (
                <li key={u.id} className="flex flex-col gap-2 py-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm text-ink-primary">
                    <span className="font-semibold">{formaterNomComplet(u)}</span>
                    {u.classe && <span className="text-ink-secondary">{isoler(u.classe.nom)}</span>}
                    {u.enfants.length > 0 && (
                      <span className="text-ink-secondary">
                        {u.enfants.map((e) => `${formaterNomComplet(e.eleve)}${e.eleve.classe ? ` (${isoler(e.eleve.classe.nom)})` : ""}`).join(" · ")}
                      </span>
                    )}
                    <EtatCompte statut={u.statut} derniereConnexionLe={u.derniereConnexionLe} />
                    <code dir="ltr" className="ms-auto text-xs text-ink-muted">{u.email ?? u.identifiant}</code>
                  </p>
                  <FormulaireAction
                    action={reinitialiserParVieScolaireAction}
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
      </fieldset>
    </div>
  );
}
