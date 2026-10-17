import Link from "next/link";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Icon } from "@/components/ui/Icon";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { matieresAvecCours } from "@/lib/cours";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { AccesStudio } from "@/components/studio/acces-studio";

/** Entrée « Cours » du menu de l'enseignant : ses matières, avec leurs chapitres. Une seule matière : on y va directement. */
export default async function CoursEnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const [t, langue, matieres] = await Promise.all([getTranslations("cours"), getLocale(), matieresAvecCours(etablissementDe(acces), acces.id)]);
  if (matieres.length === 1) redirect(`${adresseMatiere(matieres[0].matiere.id)}/cours`);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("matieres.intro")}</p>
      </div>
      <AccesStudio etablissementId={etablissementDe(acces)} />
      {matieres.length === 0 ? (
        <p className="card p-5 text-sm text-ink-secondary">{t("matieres.aucune")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {matieres.map((m) => (
            <li key={m.matiere.id}>
              <Link href={`${adresseMatiere(m.matiere.id)}/cours`} className="card flex items-center gap-3 p-5 transition-colors hover:border-vert/50 hover:bg-sauge/40">
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-lg font-bold text-ink-primary">{nomLocalise(langue, m.matiere)}</span>
                  <span className="block text-sm text-ink-secondary">{t("matieres.compte", { chapitres: m.chapitres, lecons: m.lecons })}</span>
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
