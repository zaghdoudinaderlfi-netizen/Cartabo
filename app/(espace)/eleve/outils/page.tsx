import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Archive, BookOpen, CircleHelp, Inbox, Link2, Mic, type LucideIcon } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { outilsAvancesOuverts } from "@/lib/tableau-de-bord";
import { OngletsEleve } from "@/components/direct/onglets-eleve";

const OUTILS: { cle: "casier" | "oral" | "ressources"; href: string; icone: LucideIcon; teinte: string }[] = [
  { cle: "casier", href: "/eleve/casier", icone: Inbox, teinte: "bg-mod-cahier-fond text-mod-cahier" },
  { cle: "oral", href: "/eleve/oral", icone: Mic, teinte: "bg-mod-notes-fond text-mod-notes" },
  { cle: "ressources", href: "/eleve/ressources", icone: Link2, teinte: "bg-mod-liens-fond text-mod-liens" },
];
const ANCIENS: { cle: "lecons" | "quiz"; href: string; icone: LucideIcon }[] = [
  { cle: "lecons", href: "/eleve/cours", icone: BookOpen },
  { cle: "quiz", href: "/eleve/quiz", icone: CircleHelp },
];

/** Apprendre → Outils : casier, oral, logiciels et liens, et les anciens contenus (leçons, quiz). Hors formule : introuvable. */
export default async function OutilsElevePage() {
  const acces = await exigerRole("ELEVE");
  if (!(await outilsAvancesOuverts(etablissementDe(acces)))) notFound();
  const t = await getTranslations("eleveApprendre.outils");
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <OngletsEleve actif="outils" />
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {OUTILS.map(({ cle, href, icone: Icone, teinte }) => (
          <li key={cle}>
            <Link href={href} className="card flex h-full min-h-20 items-center gap-3 p-4 transition-colors hover:border-vert/50 hover:bg-sauge/40 sm:flex-col sm:items-start">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${teinte}`}><Icone className="h-5 w-5" aria-hidden /></span>
              <span className="min-w-0">
                <span className="block font-bold text-ink-primary">{t(`${cle}.titre`)}</span>
                <span className="block text-xs text-ink-secondary">{t(`${cle}.texte`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <section aria-labelledby="anciens-eleve" className="card flex flex-col gap-3 p-5">
        <h2 id="anciens-eleve" className="flex items-center gap-2 font-bold text-ink-primary"><Archive className="h-5 w-5 text-ink-secondary" aria-hidden />{t("anciens.titre")}</h2>
        <p className="text-sm text-ink-secondary">{t("anciens.texte")}</p>
        <div className="flex flex-wrap gap-2">
          {ANCIENS.map(({ cle, href, icone: Icone }) => (
            <Link key={cle} href={href} className="btn-secondary min-h-11"><Icone className="h-4 w-4" aria-hidden />{t(`anciens.${cle}`)}</Link>
          ))}
        </div>
      </section>
    </div>
  );
}
