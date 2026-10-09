import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { CIBLES_ACCES } from "@/lib/comptes";
import { emailConfigure } from "@/lib/email";
import { anneeCourante, listerClasses } from "@/lib/structure";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { genererAccesAction } from "../comptes-actions";

// Dernière étape de la mise en route : les identifiants d'une classe entière
// (élèves, puis parents) ou des professeurs, en fiches à imprimer.
export default async function IdentifiantsPage() {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);
  const [t, annee] = await Promise.all([getTranslations("comptes.identifiants"), anneeCourante(etablissementId)]);
  const classes = annee ? await listerClasses(etablissementId, annee.id) : [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/direction/demarrage" className="link-muted text-sm">← {t("retour")}</Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <FormulaireAction action={genererAccesAction} confirmation={t("confirmer")} className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("cible")}</span>
              <select name="cible" required className="input">
                {CIBLES_ACCES.map((c) => (
                  <option key={c} value={c}>{t(`cibles.${c}`)}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("classe")}</span>
              <select name="classeId" className="input">
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{isoler(c.nom)}</option>
                ))}
              </select>
              <span className="text-xs text-ink-muted">{t("classeAide")}</span>
            </label>
            <label className="flex items-start gap-2 text-sm text-ink-primary sm:col-span-2">
              <input type="checkbox" name="tous" value="oui" className="mt-1" />
              <span>
                {t("tous")}
                <span className="block text-xs text-ink-muted">{t("tousAide")}</span>
              </span>
            </label>
            <label className="flex items-start gap-2 text-sm text-ink-primary sm:col-span-2">
              <input type="checkbox" name="email" value="oui" className="mt-1" disabled={!emailConfigure()} />
              <span>
                {t("email")}
                <span className="block text-xs text-ink-muted">{t(emailConfigure() ? "emailAide" : "emailNonConfigure")}</span>
              </span>
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-primary">{t("generer")}</button>
            </div>
            <p className="text-xs text-ink-muted sm:col-span-2">{t("aide")}</p>
          </FormulaireAction>
        </section>
      </fieldset>
    </div>
  );
}
