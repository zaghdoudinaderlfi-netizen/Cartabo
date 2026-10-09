import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { etatDemarrage } from "@/lib/demarrage";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { Progression } from "@/components/demarrage/liste-demarrage";

export default async function DirectionPage() {
  const acces = await exigerRole("DIRECTION");
  const [t, etat] = await Promise.all([getTranslations("demarrage"), etatDemarrage(etablissementDe(acces))]);
  // La liste de démarrage reste en tête du tableau de bord tant qu'il reste une
  // étape, sauf si la direction l'a masquée.
  const afficher = !etat.estDemo && !etat.masque && !etat.termine;

  return (
    <AccueilEspace acces={acces}>
      {afficher && (
        <section className="card animate-fade-in-up flex flex-col gap-4 p-6" aria-labelledby="demarrage-titre">
          <div>
            <h2 id="demarrage-titre" className="section-title">{t("titre")}</h2>
            <p className="mt-1 text-sm text-ink-secondary">{t("carte")}</p>
          </div>
          <Progression faites={etat.faites} total={etat.total} pourcent={etat.pourcent} />
          {etat.suivante && (
            <div className="rounded-lg bg-space-surface2 p-3">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{t("prochaine")}</p>
              <p className="text-sm font-semibold text-ink-primary">{t(`etapes.${etat.suivante.cle}.titre`)}</p>
              <p className="text-sm text-ink-secondary">{t(`etapes.${etat.suivante.cle}.texte`)}</p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {etat.suivante && <Link href={etat.suivante.lien} className="btn-primary">{t("commencer")}</Link>}
            <Link href="/direction/demarrage" className="btn-secondary">{t("voirTout")}</Link>
          </div>
        </section>
      )}
    </AccueilEspace>
  );
}
