import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ClipboardList, FolderOpen, Video, Wrench } from "lucide-react";

const ONGLETS = [
  { cle: "cours", href: "/enseignant/studio", icone: FolderOpen },
  { cle: "travaux", href: "/enseignant/studio/devoirs", icone: ClipboardList },
  { cle: "direct", href: "/enseignant/direct", icone: Video },
  { cle: "outils", href: "/enseignant/outils", icone: Wrench },
] as const;

export type OngletStudio = (typeof ONGLETS)[number]["cle"];

/**
 * Les quatre pages du Studio, un seul endroit pour enseigner : Mes cours,
 * Travaux et corrections, Classe virtuelle, Outils de classe. Défile de côté
 * sur téléphone ; l'onglet ouvert est annoncé aux lecteurs d'écran.
 */
export async function OngletsStudio({ actif }: { actif: OngletStudio }) {
  const t = await getTranslations("studio.onglets");
  return (
    <nav aria-label={t("titre")} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 rounded-2xl border border-space-border bg-space-surface p-1">
        {ONGLETS.map(({ cle, href, icone: Icone }) => {
          const ouvert = cle === actif;
          return (
            <li key={cle} className="flex-1">
              <Link
                href={href}
                aria-current={ouvert ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors ${ouvert ? "bg-vert text-craie shadow-sm" : "text-ink-secondary hover:bg-sauge/60 hover:text-ink-primary"}`}
              >
                <Icone className="h-4 w-4 shrink-0" aria-hidden />
                {t(cle)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
