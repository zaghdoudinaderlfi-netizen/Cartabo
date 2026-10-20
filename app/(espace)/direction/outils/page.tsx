import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { IconeOutil } from "@/components/ui/icones-outils";
import { lireOutilsStudio } from "@/lib/studio/cours";
import { DEFINITIONS } from "@/lib/studio/blocs/registre";
import { outilActif } from "@/lib/studio/types";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { reglerOutilsStudioAction } from "../outils-actions";

/** Réglages de l'établissement → outils du studio : la direction active ou désactive chaque outil. */
export default async function OutilsStudioPage() {
  const acces = await exigerRole("DIRECTION");
  const [t, tb, outils] = await Promise.all([getTranslations("studio.outils"), getTranslations("studio.blocs"), lireOutilsStudio(etablissementDe(acces))]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <fieldset disabled={acces.isDemo} className="contents">
        <FormulaireAction action={reglerOutilsStudioAction} className="card flex flex-col gap-1 p-6">
          <ul className="flex flex-col divide-y divide-space-border">
            {DEFINITIONS.map(({ meta }) => {
              const Icone = meta.icone;
              return (
                <li key={meta.type}>
                  <label className="flex min-h-14 items-center gap-3 py-2">
                    <input type="checkbox" name={`outil-${meta.type}`} value="1" defaultChecked={outilActif(outils, meta.type, meta.actifParDefaut)} className="h-5 w-5" />
                    <IconeOutil type={meta.type} icone={Icone} taille={28} />
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink-primary">{tb(`${meta.cle}.nom`)}</span>
                      <span className="block text-xs text-ink-secondary">{tb(`${meta.cle}.description`)}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="pt-3">
            <button type="submit" className="btn-primary min-h-11">{t("enregistrer")}</button>
          </div>
        </FormulaireAction>
      </fieldset>
    </div>
  );
}
