import { exigerRole, etablissementDe } from "@/lib/acces";
import { listerAbsencesDeLEleve } from "@/lib/absences";
import { lireCahierDeLEleve } from "@/lib/cahier";
import { listerNotesDeLEleve } from "@/lib/notes";
import { listerRappels } from "@/lib/pense-bete";
import { getTranslations } from "next-intl/server";
import { devoirsARendreCetteSemaine } from "@/lib/couvertures-serveur";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { ClasseADistance } from "@/components/tableau/classe-a-distance";
import { EnDirectEleve } from "@/components/direct/en-direct-eleve";
import { SuiviEleve } from "@/components/tableau/suivi-eleve";

export default async function ElevePage() {
  const acces = await exigerRole("ELEVE");
  const etablissementId = etablissementDe(acces);
  const [cahier, notes, absences, rappels, devoirs, t] = await Promise.all([
    lireCahierDeLEleve(etablissementId, acces.id),
    listerNotesDeLEleve(etablissementId, acces.id),
    listerAbsencesDeLEleve(etablissementId, acces.id),
    listerRappels(acces.id),
    devoirsARendreCetteSemaine(etablissementId, acces.id),
    getTranslations("commun.couverture"),
  ]);

  return (
    <AccueilEspace acces={acces} large couverture={{ detail: t("devoirsSemaine", { n: devoirs }) }}>
      <EnDirectEleve acces={acces} />
      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <SuiviEleve cahier={cahier} notes={notes} absences={absences} liens={{ cahier: "/eleve/cahier", notes: "/eleve/notes", absences: "/eleve/absences" }} />
        <div className="lg:col-span-2"><ClasseADistance acces={acces} /></div>
        <PenseBete rappels={rappels} />
      </div>
    </AccueilEspace>
  );
}
