import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Utensils } from "lucide-react";
import { exigerConnexion } from "@/lib/acces";
import { formaterDate } from "@/i18n/config";
import { aujourdHui } from "@/lib/absences-regles";
import { lireMenusDeLaSemaine } from "@/lib/cantine";
import { LONGUEUR_MAX_MENU, PAGE_CANTINE, joursDeLaSemaine, lundiAffiche, lundiDe, peutEcrireLeMenu, semaineSuivante } from "@/lib/cantine-regles";
import { accueilDuRole } from "@/lib/roles";
import { dateIso, parserDate } from "@/lib/structure-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { Icon } from "@/components/ui/Icon";
import { enregistrerMenusAction } from "./actions";
import { IconeModule } from "@/components/ui/icone-module";

const nomDuJour = (langue: string, date: Date) => new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { weekday: "long", timeZone: "UTC" }).format(date);

/** Menu de la cantine, semaine par semaine : lu par tous les comptes de l'établissement, écrit par la direction et la vie scolaire. */
export default async function CantinePage({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  const acces = await exigerConnexion();
  // L'administration de la plateforme n'a pas d'établissement, donc pas de cantine.
  if (!acces.etablissementId) redirect(accueilDuRole(acces.role));

  const [t, langue, demande] = await Promise.all([getTranslations("cantine"), getLocale(), searchParams]);
  const jour = aujourdHui();
  const choisie = parserDate(demande.semaine);
  const lundi = choisie ? lundiDe(choisie) : lundiAffiche(jour);
  const jours = joursDeLaSemaine(lundi);
  const menus = new Map((await lireMenusDeLaSemaine(acces.etablissementId, lundi)).map((m) => [dateIso(m.date), m]));
  const ecrit = peutEcrireLeMenu(acces.role);
  const versSemaine = (sens: 1 | -1) => `${PAGE_CANTINE}?semaine=${dateIso(semaineSuivante(lundi, sens))}`;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex animate-fade-in-up flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">{t("titre")}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{t("semaineDu", { debut: formaterDate(langue, jours[0]), fin: formaterDate(langue, jours[jours.length - 1]) })}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={versSemaine(-1)} className="btn-secondary" aria-label={t("precedente")}>
            <Icon name="chevron" size={16} className="rotate-180" />
            <span className="hidden sm:inline">{t("precedente")}</span>
          </Link>
          <Link href={PAGE_CANTINE} className="btn-ghost">{t("cetteSemaine")}</Link>
          <Link href={versSemaine(1)} className="btn-secondary" aria-label={t("suivante")}>
            <span className="hidden sm:inline">{t("suivante")}</span>
            <Icon name="chevron" size={16} />
          </Link>
        </div>
      </div>

      <ul className="grid animate-fade-in-up gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {jours.map((date) => {
          const menu = menus.get(dateIso(date));
          // En arabe, le menu arabe s'il existe ; sinon le menu français.
          const plats = ((langue === "ar" && menu?.platsAr) || menu?.plats || menu?.platsAr || "").split("\n").filter(Boolean);
          const duJour = date.getTime() === jour.getTime();
          return (
            <li key={dateIso(date)} className={`card flex flex-col gap-3 p-5 ${duJour ? "border-vert" : ""}`}>
              <h2 className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mod-quiz-fond text-mod-quiz">
                  <IconeModule icone={Utensils} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-lg font-bold capitalize text-ink-primary">{nomDuJour(langue, date)}</span>
                  <span className="block text-xs text-ink-muted">{formaterDate(langue, date)}</span>
                </span>
                {duJour && <span className="rounded-full bg-vert px-2.5 py-0.5 text-xs font-bold text-accent-fg">{t("aujourdHui")}</span>}
              </h2>
              {plats.length === 0 ? (
                <p className="text-sm text-ink-muted">{t("pasDeMenu")}</p>
              ) : (
                <ul className="flex flex-col gap-1.5 text-sm text-ink-primary">
                  {plats.map((plat, i) => (
                    <li key={i} className="flex items-start gap-2" dir="auto">
                      <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cuir" />
                      {plat}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      {ecrit && (
        <fieldset disabled={acces.isDemo} className="contents">
          <section className="card animate-fade-in-up p-6">
            <h2 className="section-title">{t("modifier")}</h2>
            <p className="mb-4 mt-1 text-sm text-ink-secondary">{t("aide")}</p>
            {/* La clé remet le formulaire à neuf quand on change de semaine. */}
            <FormulaireAction key={dateIso(lundi)} action={enregistrerMenusAction} className="flex flex-col gap-4">
              <input type="hidden" name="lundi" value={dateIso(lundi)} />
              {jours.map((date) => {
                const iso = dateIso(date);
                const menu = menus.get(iso);
                return (
                  <div key={iso} className="grid gap-3 border-t border-space-border pt-4 sm:grid-cols-[9rem_1fr_1fr]">
                    <p className="text-sm font-bold capitalize text-ink-primary">
                      {nomDuJour(langue, date)}
                      <span className="block text-xs font-normal text-ink-muted">{formaterDate(langue, date)}</span>
                    </p>
                    <label className="flex flex-col gap-1">
                      <span className="field-label">{t("enFrancais")}</span>
                      <textarea name={`plats-${iso}`} rows={3} maxLength={LONGUEUR_MAX_MENU} defaultValue={menu?.plats ?? ""} className="input" dir="ltr" lang="fr" />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="field-label">{t("enArabe")} <span className="font-normal text-ink-muted">{t("facultatif")}</span></span>
                      <textarea name={`platsAr-${iso}`} rows={3} maxLength={LONGUEUR_MAX_MENU} defaultValue={menu?.platsAr ?? ""} className="input" dir="rtl" lang="ar" />
                    </label>
                  </div>
                );
              })}
              <div>
                <button type="submit" className="btn-primary">{t("enregistrer")}</button>
              </div>
            </FormulaireAction>
          </section>
        </fieldset>
      )}
    </div>
  );
}
