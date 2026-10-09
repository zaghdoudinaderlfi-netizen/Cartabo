import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { listerAbsencesDeLEnfant, listerEnfants } from "@/lib/absences";
import { lireCahierDeLEnfant } from "@/lib/cahier";
import { listerNotesDeLEnfant } from "@/lib/notes";
import { listerRappels } from "@/lib/pense-bete";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { ClasseADistance } from "@/components/tableau/classe-a-distance";
import { SuiviEleve } from "@/components/tableau/suivi-eleve";

export default async function ParentPage() {
  const acces = await exigerRole("PARENT");
  const etablissementId = etablissementDe(acces);
  const [t, langue, enfants, rappels] = await Promise.all([
    getTranslations("tableau.parent"),
    getLocale(),
    listerEnfants(etablissementId, acces.id),
    listerRappels(acces.id),
  ]);
  // Un suivi par enfant : chaque lecture revérifie le lien parent ↔ élève.
  const suivis = await Promise.all(
    enfants.map(async (enfant) => ({
      enfant,
      cahier: await lireCahierDeLEnfant(etablissementId, acces.id, enfant.id),
      notes: (await listerNotesDeLEnfant(etablissementId, acces.id, enfant.id)) ?? [],
      absences: (await listerAbsencesDeLEnfant(etablissementId, acces.id, enfant.id)) ?? [],
    }))
  );

  return (
    <AccueilEspace acces={acces} large>
      {suivis.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("aucunEnfant")}</p>}
      {suivis.map(({ enfant, cahier, notes, absences }) => (
        <section key={enfant.id} aria-labelledby={`enfant-${enfant.id}`} className="flex flex-col gap-3">
          <h2 id={`enfant-${enfant.id}`} className="section-title">
            {nomCompletLocalise(langue, enfant)}
            {enfant.classe && <span className="font-normal text-ink-secondary"> · {isoler(enfant.classe.nom)}</span>}
          </h2>
          <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
            <SuiviEleve
              cahier={cahier}
              notes={notes}
              absences={absences}
              liens={{ cahier: `/parent/cahier?enfant=${enfant.id}`, notes: `/parent/notes?enfant=${enfant.id}`, absences: `/parent/absences?enfant=${enfant.id}` }}
            />
          </div>
        </section>
      ))}
      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="lg:col-span-2"><ClasseADistance acces={acces} /></div>
        <PenseBete rappels={rappels} />
      </div>
    </AccueilEspace>
  );
}
