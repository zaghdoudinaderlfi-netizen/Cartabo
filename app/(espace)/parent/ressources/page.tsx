import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { ressourcesDesEnfants } from "@/lib/ressources";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { ListeRessources } from "@/components/ressources/liste-ressources";

export default async function RessourcesParentPage() {
  const acces = await exigerRole("PARENT");
  const [t, tp, langue, enfants] = await Promise.all([
    getTranslations("ressources"),
    getTranslations("tableau.parent"),
    getLocale(),
    ressourcesDesEnfants(etablissementDe(acces), acces.id),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titreEleve")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("introParent")}</p>
      </div>
      {enfants.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{tp("aucunEnfant")}</p>}
      {enfants.map(({ eleve, ressources }) => (
        <section key={eleve.id} className="flex flex-col gap-3">
          <h2 className="section-title">
            {nomCompletLocalise(langue, eleve)}
            {eleve.classe && <span className="font-normal text-ink-secondary"> · {isoler(eleve.classe.nom)}</span>}
          </h2>
          <ListeRessources ressources={ressources} />
        </section>
      ))}
      <p className="text-xs text-ink-muted">{t("externe")}</p>
    </div>
  );
}
