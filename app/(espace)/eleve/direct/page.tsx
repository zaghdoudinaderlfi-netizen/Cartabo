import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { coursEnDirectDeLEleve } from "@/lib/direct";
import { prisma } from "@/lib/prisma";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { accesALaSalle } from "@/lib/visio";
import { classeVirtuelleOuverte } from "@/lib/livekit";
import { Video } from "lucide-react";
import { SalleVisio } from "@/components/direct/salle-visio";
import { Participer } from "@/components/direct/participer";
import { DocumentDuCours } from "@/components/direct/tableau-direct";
import { OngletsEleve } from "@/components/direct/onglets-eleve";

/** Les cours en direct de la classe de l'élève : rejoindre la salle, lever la main. */
export default async function DirectElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, langue, cours] = await Promise.all([getTranslations("direct.eleve"), getLocale(), coursEnDirectDeLEleve(etablissementDe(acces), acces.id)]);
  // Visio intégrée : un jeton par cours de SA classe (la liste ci-dessus ne contient que ceux-là), jamais modérateur.
  const classeVirtuelle = classeVirtuelleOuverte();
  const moi = cours.length > 0 && !classeVirtuelle ? await prisma.user.findUnique({ where: { id: acces.id }, select: { nom: true, prenom: true, nomAr: true, prenomAr: true } }) : null;
  const salle = (coursId: string) => (moi && !acces.isDemo ? accesALaSalle(coursId, { id: acces.id, nom: nomCompletLocalise(langue, moi), moderateur: false }) : null);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <OngletsEleve actif="direct" />
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      {cours.length === 0 ? (
        <section className="card animate-fade-in-up flex flex-col items-start gap-3 p-5">
          <p className="text-sm text-ink-secondary">{t("aucun")}</p>
          <Link href="/eleve/direct" className="btn-secondary">{t("actualiser")}</Link>
        </section>
      ) : (
        cours.map((c) => (
          <section key={c.id} className="card animate-fade-in-up flex flex-col gap-4 p-5">
            <div>
              <h2 className="section-title">{nomLocalise(langue, c.matiere)}</h2>
              <p className="text-sm text-ink-secondary">{t("avec", { nom: nomCompletLocalise(langue, c.enseignant) })}</p>
            </div>
            {(() => {
              const visio = salle(c.id);
              return (
                <>
                  {classeVirtuelle && (
                    <Link href={`/eleve/direct/${c.id}`} className="btn-primary w-fit">
                      <Video className="h-4 w-4" aria-hidden />
                      {t("rejoindreClasse")}
                    </Link>
                  )}
                  {visio && <SalleVisio acces={visio} titre={nomLocalise(langue, c.matiere)} micCoupe />}
                  <Participer coursId={c.id} lienVisio={visio ? null : c.lienVisio} mainInitiale={c.mainLevee} />
                </>
              );
            })()}
            <DocumentDuCours coursId={c.id} />
          </section>
        ))
      )}
      {cours.length > 0 && !classeVirtuelle && <p className="text-xs text-ink-muted">{t("externe")}</p>}
    </div>
  );
}
