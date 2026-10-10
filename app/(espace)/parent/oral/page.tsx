import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { orauxDesEnfants } from "@/lib/oral";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { Oraux } from "@/components/oral/oraux";

export default async function OralParentPage() {
  const acces = await exigerRole("PARENT");
  const [t, tp, langue, enfants] = await Promise.all([getTranslations("oral"), getTranslations("tableau.parent"), getLocale(), orauxDesEnfants(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("eleve.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("eleve.introParent")}</p>
        <p className="mt-1 text-xs text-ink-muted">{t("horsMoyenne")}</p>
      </div>
      {enfants.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{tp("aucunEnfant")}</p>}
      {enfants.map(({ eleve, oraux }) => (
        <section key={eleve.id} className="flex flex-col gap-3">
          <h2 className="section-title">
            {nomCompletLocalise(langue, eleve)}
            {eleve.classe && <span className="font-normal text-ink-secondary"> · {isoler(eleve.classe.nom)}</span>}
          </h2>
          <Oraux oraux={oraux} />
        </section>
      ))}
    </div>
  );
}
