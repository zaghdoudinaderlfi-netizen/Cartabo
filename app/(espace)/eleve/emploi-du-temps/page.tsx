import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { edtDeLEleve } from "@/lib/edt";
import { lireCadreEdt } from "@/lib/edt-generation";
import { enCase } from "@/components/edt/cases";
import { GrilleEdt } from "@/components/edt/grille-edt";
import { BarreSemaines } from "@/components/edt/barre-semaines";
import { preparerSemaine } from "@/components/edt/semaine";

export default async function EmploiDuTempsElevePage({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  const acces = await exigerRole("ELEVE");
  const etablissementId = etablissementDe(acces);
  const [t, langue, creneaux, cadre, semaine] = await Promise.all([
    getTranslations("edt"),
    getLocale(),
    edtDeLEleve(etablissementId, acces.id),
    lireCadreEdt(etablissementId),
    searchParams.then((p) => preparerSemaine(etablissementId, p.semaine)),
  ]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <h1 className="page-title animate-fade-in-up">{t("titre")}</h1>
      {semaine.semaines.length > 0 && <BarreSemaines semaines={semaine.semaines} langue={langue} selection={semaine.lundi} aujourdHui={semaine.jour} adresse="/eleve/emploi-du-temps" />}
      <GrilleEdt langue={langue} aujourdHui={semaine.aujourdHui} date={semaine.lundi} cadre={cadre} vide={t("eleve.vide")} sansCours={semaine.sansCours} jourFerme={semaine.jourFerme} cases={creneaux.map((c) => enCase(langue, c, "classe"))} />
    </div>
  );
}
