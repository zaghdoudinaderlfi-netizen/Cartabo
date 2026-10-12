import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { aujourdHui } from "@/lib/absences-regles";
import { appelsDuJour, edtDeLEnseignant } from "@/lib/edt";
import { lireCadreEdt } from "@/lib/edt-generation";
import { jourDeLaSemaine } from "@/lib/edt-regles";
import { dateIso } from "@/lib/structure-regles";
import { enCase } from "@/components/edt/cases";
import { GrilleEdt, type Ton } from "@/components/edt/grille-edt";

const TONS: Record<string, Ton> = { fait: "ok", aFaire: "attention", nonFait: "alerte", aVenir: "neutre" };

// Emploi du temps de l'enseignant. Chaque créneau ouvre sa feuille d'appel ; ceux du jour montrent où en est l'appel.
export default async function EmploiDuTempsEnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const jour = aujourdHui();
  const [t, langue, creneaux, duJour, cadre] = await Promise.all([getTranslations("edt"), getLocale(), edtDeLEnseignant(etablissementId, acces.id), appelsDuJour(etablissementId, jour, { enseignantId: acces.id }), lireCadreEdt(etablissementId)]);
  const suivi = new Map(duJour.map((c) => [c.id, c.suivi]));

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("enseignant.intro")}</p>
      </div>
      <GrilleEdt
        langue={langue}
        aujourdHui={jourDeLaSemaine(jour)}
        date={jour}
        cadre={cadre}
        vide={t("enseignant.vide")}
        cases={creneaux.map((c) => {
          const etat = suivi.get(c.id);
          // Chaque créneau ouvre sa feuille d'appel, à la date de ce jour dans la semaine en cours :
          // la feuille dit elle-même si l'appel est ouvert, pas encore ouvert ou verrouillé.
          const date = new Date(jour.getTime() + (c.jour - jourDeLaSemaine(jour)) * 86_400_000);
          return {
            ...enCase(langue, c, "enseignant"),
            href: `/enseignant/appel/${c.enseignement.classe.id}?date=${dateIso(date)}&heure=${c.heure}`,
            ...(etat ? { pastille: { texte: t(`appel.${etat}`), ton: TONS[etat] } } : {}),
          };
        })}
      />
    </div>
  );
}
