import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { BookOpen, CircleHelp, Link2, Mic, type LucideIcon } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { outilsAvancesOuverts } from "@/lib/tableau-de-bord";

const PAGES: { cle: "cours" | "quiz" | "oral" | "ressources"; href: string; icone: LucideIcon; teinte: string }[] = [
  { cle: "cours", href: "/parent/cours", icone: BookOpen, teinte: "bg-mod-cours-fond text-mod-cours" },
  { cle: "quiz", href: "/parent/quiz", icone: CircleHelp, teinte: "bg-mod-quiz-fond text-mod-quiz" },
  { cle: "oral", href: "/parent/oral", icone: Mic, teinte: "bg-mod-notes-fond text-mod-notes" },
  { cle: "ressources", href: "/parent/ressources", icone: Link2, teinte: "bg-mod-liens-fond text-mod-liens" },
];

/** Apprentissages des enfants : une seule entrée de menu pour leçons, quiz, oral, logiciels et liens. Hors formule : introuvable. */
export default async function ApprentissagesParentPage() {
  const acces = await exigerRole("PARENT");
  if (!(await outilsAvancesOuverts(etablissementDe(acces)))) notFound();
  const t = await getTranslations("parentApprentissages");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2">
        {PAGES.map(({ cle, href, icone: Icone, teinte }) => (
          <li key={cle}>
            <Link href={href} className="card flex h-full min-h-20 items-center gap-3 p-4 transition-colors hover:border-vert/50 hover:bg-sauge/40">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${teinte}`}><Icone className="h-5 w-5" aria-hidden /></span>
              <span className="min-w-0">
                <span className="block font-bold text-ink-primary">{t(`${cle}.titre`)}</span>
                <span className="block text-xs text-ink-secondary">{t(`${cle}.texte`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
