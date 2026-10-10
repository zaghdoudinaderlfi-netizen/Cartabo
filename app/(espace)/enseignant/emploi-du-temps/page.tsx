import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { aujourdHui } from "@/lib/absences-regles";
import { appelsDuJour, edtDeLEnseignant } from "@/lib/edt";
import { jourDeLaSemaine } from "@/lib/edt-regles";
import { dateIso } from "@/lib/structure-regles";
import { enCase } from "@/components/edt/cases";
import { GrilleEdt, type Ton } from "@/components/edt/grille-edt";

const TONS: Record<string, Ton> = { fait: "ok", aFaire: "attention", nonFait: "alerte", aVenir: "neutre" };

// Emploi du temps de l'enseignant. Les cours du jour ouvrent la feuille d'appel.
export default async function EmploiDuTempsEnseignantPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const jour = aujourdHui();
  const [t, langue, creneaux, duJour] = await Promise.all([getTranslations("edt"), getLocale(), edtDeLEnseignant(etablissementId, acces.id), appelsDuJour(etablissementId, jour, { enseignantId: acces.id })]);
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
        vide={t("enseignant.vide")}
        cases={creneaux.map((c) => {
          const etat = suivi.get(c.id);
          return {
            ...enCase(langue, c, "enseignant"),
            // Seuls les cours d'aujourd'hui mènent à l'appel : la feuille dit si elle est ouverte ou verrouillée.
            ...(etat ? { href: `/enseignant/appel/${c.enseignement.classe.id}?date=${dateIso(jour)}&heure=${c.heure}`, pastille: { texte: t(`appel.${etat}`), ton: TONS[etat] } } : {}),
          };
        })}
      />
    </div>
  );
}
