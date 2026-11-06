import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ClipboardList, Video, Wrench } from "lucide-react";

const ONGLETS = [
  { cle: "travaux", href: "/eleve/devoirs", icone: ClipboardList },
  { cle: "direct", href: "/eleve/direct", icone: Video },
  { cle: "outils", href: "/eleve/outils", icone: Wrench },
] as const;

/** Les trois pages « Apprendre » de l'élève, comme le Studio du prof : Mes cours et travaux, Cours en direct, Outils. */
export async function OngletsEleve({ actif }: { actif: (typeof ONGLETS)[number]["cle"] }) {
  const t = await getTranslations("eleveApprendre.onglets");
  return (
    <nav aria-label={t("titre")}>
      <ul className="flex gap-1 rounded-2xl border border-space-border bg-space-surface p-1">
        {ONGLETS.map(({ cle, href, icone: Icone }) => {
          const ouvert = cle === actif;
          return (
            <li key={cle} className="min-w-0 flex-1">
              <Link href={href} aria-current={ouvert ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-center text-xs font-bold leading-tight sm:min-h-11 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm transition-colors ${ouvert ? "bg-vert text-craie shadow-sm" : "text-ink-secondary hover:bg-sauge/60 hover:text-ink-primary"}`}>
                <Icone className="h-5 w-5 shrink-0 sm:h-4 sm:w-4" aria-hidden />
                {t(cle)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
