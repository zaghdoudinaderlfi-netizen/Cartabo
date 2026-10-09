import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { formaterNomComplet } from "@/lib/utilisateurs";
import { TYPES_ETABLISSEMENT, listerEtablissements } from "@/lib/etablissements";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { creerEtablissementAction } from "./actions";

export default async function EtablissementsPage() {
  const acces = await exigerRole("SUPER_ADMIN");

  const [t, tt, langue, etablissements] = await Promise.all([
    getTranslations("admin"),
    getTranslations("types"),
    getLocale(),
    listerEtablissements(),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-4">{t("liste", { n: etablissements.length })}</h2>
        {etablissements.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("aucun")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {etablissements.map((e) => (
              <li key={e.id} className="py-3">
                <p className="font-semibold text-ink-primary">
                  <Link href={`/admin/etablissements/${e.id}`} className="hover:text-neon-cyan">{nomLocalise(langue, e)}</Link>
                  {e.estDemo && <span className="ms-2 text-xs font-bold text-neon-cyan">{t("demo")}</span>}
                </p>
                <p className="text-sm text-ink-secondary">
                  {tt(e.type)} · {e.ville} · {t("creeLe", { date: formaterDate(langue, e.createdAt) })}
                </p>
                <p className="text-xs text-ink-muted">
                  {t("nbComptes", { n: e._count.utilisateurs })} · {t("nbClasses", { n: e._count.classes })}
                </p>
                <p className="mt-1 text-sm text-ink-secondary">
                  {t("direction")}{" "}
                  {e.utilisateurs.length === 0
                    ? t("aucuneDirection")
                    : e.utilisateurs.map((u) => (
                        <span key={u.id} className="me-2 inline-block">
                          {formaterNomComplet(u)} <span dir="ltr">({u.email})</span>
                          {u.statut === "SUSPENDU" && ` — ${t("suspendu")}`}
                        </span>
                      ))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("nouveau")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("nouveauIntro")}</p>
          <FormulaireAction action={creerEtablissementAction} className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("nom")}</span>
              <input name="nom" required maxLength={80} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("nomAr")}</span>
              <input name="nomAr" maxLength={80} className="input" dir="rtl" lang="ar" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("type")}</span>
              <select name="type" required className="input">
                {TYPES_ETABLISSEMENT.map((type) => (
                  <option key={type} value={type}>{tt(type)}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("ville")}</span>
              <input name="ville" required maxLength={80} className="input" dir="auto" />
            </label>

            <h3 className="eyebrow mt-2 sm:col-span-2">{t("compteDirection")}</h3>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("prenomDirection")}</span>
              <input name="prenomDirection" maxLength={80} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("nomDirection")}</span>
              <input name="nomDirection" required maxLength={80} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="field-label">{t("email")}</span>
              <input name="email" type="email" required autoComplete="off" className="input" dir="ltr" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary">{t("creer")}</button>
            </div>
            <p className="text-xs text-ink-muted sm:col-span-2">{t("aideMotDePasse")}</p>
          </FormulaireAction>
        </section>
      </fieldset>
    </div>
  );
}
