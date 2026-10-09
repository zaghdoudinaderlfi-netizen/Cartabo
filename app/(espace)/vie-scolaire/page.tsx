import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarPlus, KeyRound, ListChecks, Zap } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { listerRappels } from "@/lib/pense-bete";
import { AccueilEspace } from "@/components/espace/accueil-espace";
import { PenseBete } from "@/components/pense-bete/pense-bete";
import { Bloc } from "@/components/tableau/bloc";
import { BlocsAbsences } from "@/components/tableau/blocs-absences";

export default async function VieScolairePage() {
  const acces = await exigerRole("VIE_SCOLAIRE");
  const [t, rappels] = await Promise.all([getTranslations("tableau.vie.raccourcis"), listerRappels(acces.id)]);

  return (
    <AccueilEspace acces={acces} large>
      <div className="grid gap-6 lg:grid-cols-3 [&>*]:min-w-0">
        <BlocsAbsences etablissementId={etablissementDe(acces)} base="/vie-scolaire/absences" />
        <Bloc titre={t("titre")} icone={Zap} module="reglages" className="lg:col-span-2">
          <div className="flex flex-wrap gap-2">
            <Link href="/vie-scolaire/absences" className="btn-primary"><CalendarPlus className="h-4 w-4" aria-hidden />{t("signaler")}</Link>
            <Link href="/vie-scolaire/absences" className="btn-secondary"><ListChecks className="h-4 w-4" aria-hidden />{t("suivi")}</Link>
            <Link href="/vie-scolaire/comptes" className="btn-secondary"><KeyRound className="h-4 w-4" aria-hidden />{t("comptes")}</Link>
          </div>
        </Bloc>
        <PenseBete rappels={rappels} />
      </div>
    </AccueilEspace>
  );
}
