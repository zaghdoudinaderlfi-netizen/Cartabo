import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { coursDesEnfants } from "@/lib/cours";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { ListeCours } from "@/components/cours/liste-cours";

export default async function CoursParentPage() {
  const acces = await exigerRole("PARENT");
  const [t, tp, langue, enfants] = await Promise.all([
    getTranslations("cours.eleve"),
    getTranslations("tableau.parent"),
    getLocale(),
    coursDesEnfants(etablissementDe(acces), acces.id),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("introParent")}</p>
      </div>
      {enfants.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{tp("aucunEnfant")}</p>}
      {enfants.map(({ eleve, chapitres }) => (
        <section key={eleve.id} className="flex flex-col gap-3">
          <h2 className="section-title">
            {nomCompletLocalise(langue, eleve)}
            {eleve.classe && <span className="font-normal text-ink-secondary"> · {isoler(eleve.classe.nom)}</span>}
          </h2>
          <ListeCours chapitres={chapitres} base="/parent/cours" />
        </section>
      ))}
    </div>
  );
}
