import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Archive, BookOpen, Presentation, ChartColumn, CircleHelp, Dices, FileText, Inbox, Link2, Mic, type LucideIcon } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { prisma } from "@/lib/prisma";
import { outilsAvancesOuverts } from "@/lib/tableau-de-bord";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { OngletsStudio } from "@/components/studio/onglets-studio";

/** Les outils de la classe, utilisés pendant ou autour du cours. */
const OUTILS: { cle: "casier" | "oral" | "tirage" | "ressources" | "suivi"; chemin: string; icone: LucideIcon; teinte: string }[] = [
  { cle: "tirage", chemin: "/tirage", icone: Dices, teinte: "bg-mod-absences-fond text-mod-absences" },
  { cle: "casier", chemin: "/casier", icone: Inbox, teinte: "bg-mod-cahier-fond text-mod-cahier" },
  { cle: "oral", chemin: "/oral", icone: Mic, teinte: "bg-mod-notes-fond text-mod-notes" },
  { cle: "ressources", chemin: "/ressources", icone: Link2, teinte: "bg-mod-liens-fond text-mod-liens" },
  { cle: "suivi", chemin: "/suivi", icone: ChartColumn, teinte: "bg-mod-cours-fond text-mod-cours" },
];

/** Les anciens modules, remplacés par le studio : consultables, plus dans le menu. */
const ANCIENS: { cle: "cours" | "quiz" | "fiches"; chemin: string; icone: LucideIcon }[] = [
  { cle: "cours", chemin: "/cours", icone: BookOpen },
  { cle: "quiz", chemin: "/quiz", icone: CircleHelp },
  { cle: "fiches", chemin: "/fiches", icone: FileText },
];

/** Studio → Outils de classe : les outils de chaque matière de l'enseignant, et ses anciens contenus. Hors formule : introuvable. */
export default async function OutilsDeClassePage() {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  if (!(await outilsAvancesOuverts(etablissementId))) notFound();
  const [t, tOutil, tTableau, langue, matieres] = await Promise.all([
    getTranslations("studio.outilsClasse"),
    getTranslations("tableau.matieres.outil"),
    getTranslations("classe.tableauBlanc"),
    getLocale(),
    prisma.matiere.findMany({
      where: { etablissementId, enseignements: { some: { enseignantId: acces.id, classe: { etablissementId, anneeScolaire: { courante: true } } } } },
      orderBy: { nom: "asc" },
      select: { id: true, nom: true, nomAr: true },
    }),
  ]);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <OngletsStudio actif="outils" />
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <Link href="/enseignant/outils/tableau" className="card flex items-center gap-4 p-5 transition-colors hover:border-vert/50 hover:bg-sauge/40 animate-fade-in-up">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-mod-messages-fond text-mod-messages"><Presentation className="h-6 w-6" aria-hidden /></span>
        <span className="min-w-0">
          <span className="block font-heading text-lg font-extrabold text-ink-primary">{tTableau("tuileTitre")}</span>
          <span className="block text-sm text-ink-secondary">{tTableau("tuileTexte")}</span>
        </span>
      </Link>

      {matieres.length === 0 ? (
        <p className="card p-6 text-sm text-ink-secondary">{t("aucuneMatiere")}</p>
      ) : (
        matieres.map((m) => (
          <section key={m.id} aria-labelledby={`outils-${m.id}`} className="card flex flex-col gap-3 p-5 animate-fade-in-up">
            <h2 id={`outils-${m.id}`} className="section-title">{nomLocalise(langue, m)}</h2>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {OUTILS.map(({ cle, chemin, icone: Icone, teinte }) => (
                <li key={cle}>
                  <Link href={`${adresseMatiere(m.id)}${chemin}`} className="flex h-full min-h-16 items-center gap-3 rounded-xl border border-space-border p-3 transition-colors hover:border-vert/50 hover:bg-sauge/40">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${teinte}`}><Icone className="h-5 w-5" aria-hidden /></span>
                    <span className="min-w-0">
                      <span className="block font-bold text-ink-primary">{tOutil(`${cle}.titre`)}</span>
                      <span className="block text-xs text-ink-secondary">{tOutil(`${cle}.texte`)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {matieres.length > 0 && (
        <details className="card group p-5 animate-fade-in-up">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-space-surface2 text-ink-secondary"><Archive className="h-5 w-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-ink-primary">{t("anciens.titre")}</span>
              <span className="block text-xs text-ink-secondary">{t("anciens.texte")}</span>
            </span>
            <span aria-hidden className="text-ink-muted transition-transform group-open:rotate-180">▾</span>
          </summary>
          <div className="mt-4 flex flex-col gap-4">
            {matieres.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center gap-2">
                <span className="w-full text-sm font-bold text-ink-primary sm:w-52">{nomLocalise(langue, m)}</span>
                {ANCIENS.map(({ cle, chemin, icone: Icone }) => (
                  <Link key={cle} href={`${adresseMatiere(m.id)}${chemin}`} className="btn-secondary min-h-11">
                    <Icone className="h-4 w-4" aria-hidden />
                    {t(`anciens.${cle}`)}
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
