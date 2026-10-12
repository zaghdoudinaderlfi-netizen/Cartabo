import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { BookOpen } from "lucide-react";
import { Icon } from "@/components/ui/Icon";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { tableauDeBordEnseignant } from "@/lib/tableau-de-bord";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { IconeModule } from "@/components/ui/icone-module";

/** Les matières de l'enseignant : une carte par matière, vers son espace. */
export default async function MesMatieresPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const [t, langue, { matieres }] = await Promise.all([
    getTranslations("tableau.matieres"),
    getLocale(),
    tableauDeBordEnseignant(etablissementDe(acces), acces.id),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      {matieres.length === 0 ? (
        <p className="card p-5 text-sm text-ink-secondary">{t("aucune")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {matieres.map((g) => (
            <li key={g.matiere.id}>
              <Link href={adresseMatiere(g.matiere.id)} className="card-interactive flex items-center gap-4 p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-mod-cours-fond text-mod-cours">
                  <IconeModule icone={BookOpen} taille={24} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-lg font-bold text-ink-primary">{nomLocalise(langue, g.matiere)}</span>
                  <span className="block text-sm text-ink-secondary">
                    {t("classes", { n: g.cours.length })} · {g.cours.map((c) => isoler(c.classe.nom)).join(" · ")}
                  </span>
                  <span className="block text-xs text-ink-muted">
                    {t("cahiers", { n: g.cahiersACompleter.length })} · {t("notes", { n: g.notesASaisir.length })}
                  </span>
                </span>
                <Icon name="chevron" className="h-5 w-5 shrink-0 text-ink-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
