import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerConnexion } from "@/lib/acces";
import { formaterDateHeure } from "@/lib/messagerie-regles";
import { lireSonFil } from "@/lib/support";
import { PAGE_SUPPORT_PLATEFORME, TEXTE_MAX_SUPPORT } from "@/lib/support-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { FilSupportAffiche } from "@/components/messagerie/fil-support";
import { ecrireAuSupportAction } from "@/app/support-actions";

/** Le fil du compte connecté avec le support de Cartabo : problèmes techniques, questions sur la plateforme. */
export default async function SupportPage() {
  const acces = await exigerConnexion();
  // L'équipe du support a sa propre page, avec tous les fils.
  if (acces.role === "SUPER_ADMIN") redirect(PAGE_SUPPORT_PLATEFORME);
  const [t, langue, fil] = await Promise.all([getTranslations("support"), getLocale(), lireSonFil(acces)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <section className="card flex min-h-[20rem] animate-fade-in-up flex-col">
        <div className="flex flex-1 flex-col">
          <FilSupportAffiche cote="compte" vide={t("vide")} messages={(fil?.messages ?? []).map((m) => ({ id: m.id, texte: m.texte, duSupport: m.duSupport, quand: formaterDateHeure(langue, m.createdAt) }))} />
        </div>
        <fieldset disabled={acces.isDemo} className="contents">
          <FormulaireAction action={ecrireAuSupportAction} className="flex items-end gap-2 border-t border-space-border p-4 sm:px-6">
            <label htmlFor="support-texte" className="sr-only">{t("ecrire")}</label>
            <textarea id="support-texte" name="texte" required rows={2} maxLength={TEXTE_MAX_SUPPORT} placeholder={t("ecrire")} className="input flex-1 resize-y" dir="auto" />
            <button type="submit" className="btn-primary shrink-0">{t("envoyer")}</button>
          </FormulaireAction>
        </fieldset>
      </section>
    </div>
  );
}
