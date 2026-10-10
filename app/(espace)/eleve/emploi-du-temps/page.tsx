import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { aujourdHui } from "@/lib/absences-regles";
import { edtDeLEleve } from "@/lib/edt";
import { jourDeLaSemaine } from "@/lib/edt-regles";
import { enCase } from "@/components/edt/cases";
import { GrilleEdt } from "@/components/edt/grille-edt";

export default async function EmploiDuTempsElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, langue, creneaux] = await Promise.all([getTranslations("edt"), getLocale(), edtDeLEleve(etablissementDe(acces), acces.id)]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <h1 className="page-title animate-fade-in-up">{t("titre")}</h1>
      <GrilleEdt langue={langue} aujourdHui={jourDeLaSemaine(aujourdHui())} vide={t("eleve.vide")} cases={creneaux.map((c) => enCase(langue, c, "classe"))} />
    </div>
  );
}
