import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ListChecks } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { listerClassesDuSuivi } from "@/lib/absences";
import { listerPeriodes } from "@/lib/bulletins";
import { compterComptes } from "@/lib/comptes";
import { etatDemarrage } from "@/lib/demarrage";
import { listerRappels } from "@/lib/pense-bete";
import { photoDeCouverture } from "@/lib/couvertures-serveur";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { Progression } from "@/components/demarrage/liste-demarrage";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { Bloc, Chiffre } from "@/components/tableau/bloc";
import { BlocsAbsences } from "@/components/tableau/blocs-absences";

export default async function DirectionPage() {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);
  const [t, td, langue, etat, comptes, classes, periodes, rappels, photo] = await Promise.all([
    getTranslations("demarrage"),
    getTranslations("tableau.direction"),
    getLocale(),
    etatDemarrage(etablissementId),
    compterComptes(etablissementId),
    listerClassesDuSuivi(etablissementId),
    listerPeriodes(etablissementId),
    listerRappels(acces.id),
    // Couverture : la photo de l'établissement s'il en a envoyé une, sinon la couverture générale.
    photoDeCouverture(etablissementId, "etablissement"),
  ]);
  const nombre = (role: string) => comptes.find((c) => c.role === role)?._count ?? 0;
  // La liste de démarrage reste en tête du tableau de bord tant qu'il reste une
  // étape, sauf si la direction l'a masquée.
  const afficher = !etat.estDemo && !etat.masque && !etat.termine;

  return (
    <AccueilEspace acces={acces} large couverture={{ photo }}>
      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        {afficher && (
          <Bloc titre={t("titre")} icone={ListChecks} module="reglages" className="gap-4 lg:col-span-3">
            <p className="-mt-2 text-sm text-ink-secondary">{t("carte")}</p>
            <Progression faites={etat.faites} total={etat.total} pourcent={etat.pourcent} />
            {etat.suivante && (
              <div className="rounded-lg bg-sauge/60 p-3">
                <p className="eyebrow">{t("prochaine")}</p>
                <p className="text-sm font-bold text-ink-primary">{t(`etapes.${etat.suivante.cle}.titre`)}</p>
                <p className="text-sm text-ink-secondary">{t(`etapes.${etat.suivante.cle}.texte`)}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {etat.suivante && <Link href={etat.suivante.lien} className="btn-primary">{t("commencer")}</Link>}
              <Link href="/direction/demarrage" className="btn-secondary">{t("voirTout")}</Link>
            </div>
          </Bloc>
        )}

        <BlocsAbsences etablissementId={etablissementId} base="/direction/absences" />

        <Bloc titre={td("chiffres.titre")} icone="statistiques" module="reglages" className="lg:col-span-2">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Chiffre valeur={nombre("ELEVE")} libelle={td("chiffres.eleves")} />
            <Chiffre valeur={nombre("ENSEIGNANT")} libelle={td("chiffres.enseignants")} />
            <Chiffre valeur={nombre("PARENT")} libelle={td("chiffres.parents")} />
            <Chiffre valeur={classes.length} libelle={td("chiffres.classes")} />
          </div>
        </Bloc>

        <Bloc titre={td("trimestres.titre")} icone="bulletins" module="notes">
          {periodes.length === 0 ? (
            <p className="flex-1 text-sm text-ink-secondary">{td("trimestres.aucun")}</p>
          ) : (
            <ul className="flex flex-1 flex-col divide-y divide-space-border">
              {periodes.map((p) => (
                <li key={p.id} className="py-2">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-primary">
                    {nomLocalise(langue, p)}
                    <span className={p.cloturee ? "badge-succes h-6 px-2" : "badge-neutre h-6 px-2"}>{td(p.cloturee ? "trimestres.cloture" : "trimestres.ouvert")}</span>
                  </p>
                  <p className="text-xs text-ink-muted">{formaterDate(langue, p.dateDebut)} – {formaterDate(langue, p.dateFin)}</p>
                </li>
              ))}
            </ul>
          )}
          <Link href="/direction/bulletins" className="link-muted mt-3 text-sm">{td("trimestres.gerer")}</Link>
        </Bloc>

        <div className="lg:col-span-3"><PenseBete rappels={rappels} /></div>
      </div>
    </AccueilEspace>
  );
}
