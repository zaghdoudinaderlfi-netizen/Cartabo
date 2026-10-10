import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { EDITEUR } from "@/lib/editeur";
import { LegalLinks } from "@/components/legal-links";

/**
 * Page légale (mentions ou confidentialité) : ses sections viennent des
 * messages « legal.<page>.sections », dans l'ordre donné ici.
 */
export async function PageLegale({ page, sections, children }: { page: "mentions" | "confidentialite"; sections: readonly string[]; /** Section propre à la page, placée après les autres. */ children?: React.ReactNode }) {
  const [t, tc] = await Promise.all([getTranslations("legal"), getTranslations("commun")]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Link href="/" className="link-muted text-sm font-medium">
        ← {tc("retourAccueil")}
      </Link>

      <article className="card flex flex-col gap-8 p-6 sm:p-10">
        <header>
          <h1 className="font-heading text-2xl font-bold text-ink-primary sm:text-3xl">{t(`${page}.titre`)}</h1>
          <p className="mt-2 text-sm text-ink-secondary">{t("maj")}</p>
        </header>

        {sections.map((cle) => (
          <section key={cle} className="flex flex-col gap-2">
            <h2 className="font-heading text-lg font-semibold text-ink-primary">{t(`${page}.sections.${cle}.titre`)}</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
              {t(`${page}.sections.${cle}.texte`, EDITEUR)}
            </p>
          </section>
        ))}
        {children}
      </article>

      <LegalLinks className="justify-center text-xs text-ink-muted" />
    </div>
  );
}
