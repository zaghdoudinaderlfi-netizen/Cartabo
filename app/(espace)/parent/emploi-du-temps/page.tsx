import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { listerEnfants } from "@/lib/absences";
import { edtDeLEnfant } from "@/lib/edt";
import { lireCadreEdt } from "@/lib/edt-generation";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { enCase } from "@/components/edt/cases";
import { GrilleEdt } from "@/components/edt/grille-edt";
import { BarreSemaines } from "@/components/edt/barre-semaines";
import { preparerSemaine } from "@/components/edt/semaine";

export default async function EmploiDuTempsParentPage({ searchParams }: { searchParams: Promise<{ enfant?: string; semaine?: string }> }) {
  const acces = await exigerRole("PARENT");
  const etablissementId = etablissementDe(acces);
  const [t, langue, enfants, { enfant: demande, semaine: semaineDemandee }] = await Promise.all([getTranslations("edt"), getLocale(), listerEnfants(etablissementId, acces.id), searchParams]);
  // L'enfant vient de l'adresse : on ne retient qu'un élève lié à ce parent.
  const enfant = enfants.find((e) => e.id === demande) ?? enfants[0];
  const [creneaux, cadre, semaine] = await Promise.all([enfant ? edtDeLEnfant(etablissementId, acces.id, enfant.id) : null, lireCadreEdt(etablissementId), preparerSemaine(etablissementId, semaineDemandee)]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <h1 className="page-title animate-fade-in-up">{t("titre")}</h1>
      {!enfant || !creneaux ? (
        <p className="card p-6 text-sm text-ink-muted">{t("parent.aucunEnfant")}</p>
      ) : (
        <>
          {enfants.length > 1 && (
            <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("parent.enfants")}>
              {enfants.map((e) => (
                <Link key={e.id} href={`/parent/emploi-du-temps?enfant=${e.id}`} aria-current={e.id === enfant.id ? "page" : undefined} className={e.id === enfant.id ? "btn-primary" : "btn-secondary"}>
                  {nomCompletLocalise(langue, e)}
                  {e.classe && <span className="font-normal opacity-80">{isoler(e.classe.nom)}</span>}
                </Link>
              ))}
            </nav>
          )}
          {semaine.semaines.length > 0 && <BarreSemaines semaines={semaine.semaines} langue={langue} selection={semaine.lundi} aujourdHui={semaine.jour} adresse={`/parent/emploi-du-temps?enfant=${enfant.id}`} />}
          <GrilleEdt langue={langue} aujourdHui={semaine.aujourdHui} date={semaine.lundi} cadre={cadre} vide={t("eleve.vide")} sansCours={semaine.sansCours} jourFerme={semaine.jourFerme} cases={creneaux.map((c) => enCase(langue, c, "classe"))} />
        </>
      )}
    </div>
  );
}
