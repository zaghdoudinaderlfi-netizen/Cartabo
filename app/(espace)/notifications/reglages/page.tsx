import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerConnexion } from "@/lib/acces";
import { lirePreferences } from "@/lib/notifications";
import { HABILLAGE, TYPES_NOTIFICATION, preferenceParDefaut } from "@/lib/notifications-regles";
import { PAGE_NOTIFICATIONS } from "@/lib/roles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { Icon } from "@/components/ui/Icon";
import { reglerNotificationsAction } from "../actions";

/** Réglages des notifications du compte : téléphone et email, type par type. */
export default async function ReglagesNotificationsPage() {
  const acces = await exigerConnexion();
  const [t, reglees] = await Promise.all([getTranslations("notifications.prefs"), lirePreferences(acces.id)]);
  const tc = await getTranslations("commun");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={PAGE_NOTIFICATIONS} className="link-muted inline-flex items-center gap-1 text-sm">
          <Icon name="chevron" size={14} className="rotate-180" />
          {tc("retour")}
        </Link>
        <h1 className="page-title mt-2">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <FormulaireAction action={reglerNotificationsAction} className="card animate-fade-in-up flex flex-col gap-4 p-6">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-space-border text-start">
                  <th scope="col" className="py-2 text-start font-bold text-ink-primary">{t("type")}</th>
                  <th scope="col" className="px-2 py-2 text-center font-bold text-ink-primary">{t("dansLApp")}</th>
                  <th scope="col" className="px-2 py-2 text-center font-bold text-ink-primary">{t("push")}</th>
                  <th scope="col" className="px-2 py-2 text-center font-bold text-ink-primary">{t("email")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-space-border">
                {TYPES_NOTIFICATION.map((type) => {
                  const pref = reglees.find((r) => r.type === type) ?? preferenceParDefaut(type, "NORMALE", acces.role);
                  return (
                    <tr key={type}>
                      <th scope="row" className="py-3 text-start font-normal text-ink-primary">
                        <span className="flex items-center gap-2">
                          <Icon name={HABILLAGE[type].icone} size={18} />
                          {t(`types.${type}`)}
                        </span>
                      </th>
                      <td className="px-2 text-center text-xs text-ink-muted">{t("toujours")}</td>
                      <td className="px-2 text-center">
                        <input type="checkbox" name={`push-${type}`} defaultChecked={pref.push} aria-label={`${t(`types.${type}`)} — ${t("push")}`} className="h-5 w-5" />
                      </td>
                      <td className="px-2 text-center">
                        <input type="checkbox" name={`email-${type}`} defaultChecked={pref.email} aria-label={`${t(`types.${type}`)} — ${t("email")}`} className="h-5 w-5" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink-muted">{t("annoncesUrgentes")}</p>
          <div>
            <button type="submit" className="btn-primary">{t("enregistrer")}</button>
          </div>
        </FormulaireAction>
      </fieldset>
    </div>
  );
}
