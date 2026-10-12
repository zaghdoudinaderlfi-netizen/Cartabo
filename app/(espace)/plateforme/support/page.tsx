import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { formaterDateHeure, formaterQuand } from "@/lib/messagerie-regles";
import { lireFilParLeSupport, listerFilsParLeSupport } from "@/lib/support";
import { PAGE_SUPPORT_PLATEFORME, TEXTE_MAX_SUPPORT } from "@/lib/support-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { FilSupportAffiche } from "@/components/messagerie/fil-support";
import { Compteur } from "@/components/notifications/compteur";
import { Monogramme } from "@/components/ui/monogramme";
import { repondreAuFilAction } from "@/app/support-actions";

/** Support, côté équipe de Cartabo : tous les fils (comptes et visiteurs de l'accueil), et la réponse. */
export default async function SupportPlateformePage({ searchParams }: { searchParams: Promise<{ fil?: string }> }) {
  await exigerRole("SUPER_ADMIN");
  const [t, tr, langue, demande] = await Promise.all([getTranslations("support"), getTranslations("roles"), getLocale(), searchParams]);
  // Le fil est lu avant la liste : son compteur de non-lus y est déjà remis à zéro.
  const ouvert = demande.fil ? await lireFilParLeSupport(demande.fil) : null;
  const fils = await listerFilsParLeSupport();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("plateforme.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("plateforme.intro")}</p>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <section className={`card animate-fade-in-up overflow-hidden ${ouvert ? "hidden lg:block" : ""}`}>
          {fils.length === 0 ? (
            <p className="p-6 text-sm text-ink-muted">{t("plateforme.aucun")}</p>
          ) : (
            <ul className="divide-y divide-space-border">
              {fils.map((f) => (
                <li key={f.id}>
                  <Link href={`${PAGE_SUPPORT_PLATEFORME}?fil=${f.id}`} className={`flex gap-3 px-4 py-3 hover:bg-sauge/50 ${f.id === ouvert?.id ? "bg-sauge" : f.nonLusSupport > 0 ? "notif-non-lue" : ""}`}>
                    <Monogramme nom={f.nom} taille="md" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className={`min-w-0 flex-1 truncate text-sm text-ink-primary ${f.nonLusSupport > 0 ? "font-bold" : "font-semibold"}`} dir="auto">{f.nom}</span>
                        <span className="shrink-0 text-xs text-ink-muted" dir="ltr">{formaterQuand(langue, f.dernierMessageLe)}</span>
                      </span>
                      <span className="block truncate text-xs text-ink-muted">{f.user ? tr(f.user.role) : `${t("plateforme.visiteur")} · ${f.contact ?? ""}`}</span>
                      <span className="block truncate text-sm text-ink-secondary" dir="auto">{f.messages[0]?.texte}</span>
                    </span>
                    <Compteur nombre={f.nonLusSupport} className="mt-1 !shadow-none" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {ouvert ? (
          <section className="card flex min-h-[24rem] animate-fade-in-up flex-col">
            <header className="border-b border-space-border p-4 sm:px-6">
              <Link href={PAGE_SUPPORT_PLATEFORME} className="link-muted mb-1 block w-fit text-sm lg:hidden">{t("plateforme.retour")}</Link>
              <h2 className="section-title" dir="auto">{ouvert.nom}</h2>
              <p className="text-sm text-ink-secondary" dir="auto">
                {ouvert.user ? [tr(ouvert.user.role), ouvert.user.email].filter(Boolean).join(" · ") : `${t("plateforme.visiteur")} · ${ouvert.contact ?? ""}`}
              </p>
            </header>
            <div className="flex flex-1 flex-col">
              <FilSupportAffiche cote="support" vide={t("vide")} messages={ouvert.messages.map((m) => ({ id: m.id, texte: m.texte, duSupport: m.duSupport, quand: formaterDateHeure(langue, m.createdAt) }))} />
            </div>
            {/* Un visiteur sans compte ne lit la réponse que dans la bulle de l'accueil, s'il y revient avec le même navigateur : son contact reste le moyen sûr. */}
            {!ouvert.userId && <p className="border-t border-space-border bg-attention-fond px-4 py-2 text-sm text-attention-texte sm:px-6">{t(ouvert.jetonHash ? "plateforme.visiteurSuivi" : "plateforme.visiteurAide", { contact: ouvert.contact ?? "" })}</p>}
            <FormulaireAction key={ouvert.messages.length} action={repondreAuFilAction} className="flex items-end gap-2 border-t border-space-border p-4 sm:px-6">
              <input type="hidden" name="filId" value={ouvert.id} />
              <label htmlFor="reponse-support" className="sr-only">{t("plateforme.repondre")}</label>
              <textarea id="reponse-support" name="texte" required rows={2} maxLength={TEXTE_MAX_SUPPORT} placeholder={t("plateforme.repondre")} className="input flex-1 resize-y" dir="auto" />
              <button type="submit" className="btn-primary shrink-0">{t("envoyer")}</button>
            </FormulaireAction>
          </section>
        ) : (
          <p className="card hidden p-6 text-sm text-ink-muted lg:block">{t("plateforme.choisir")}</p>
        )}
      </div>
    </div>
  );
}
