import { getTranslations } from "next-intl/server";
import { isoler } from "@/i18n/config";
import { LONGUEUR_MAX_CONSIGNE, LONGUEUR_MAX_TITRE } from "@/lib/casier-regles";
import { dateIso } from "@/lib/structure-regles";

/** Champs d'un casier : titre, consigne, date limite, classes. À placer dans un FormulaireAction relié à enregistrerCasierAction. */
export async function ChampsCasier({ matiereId, classes, casier }: { matiereId: string; classes: { id: string; nom: string }[]; casier?: { id: string; titre: string; consigne: string; pourLe: Date | null; classeIds: string[] } }) {
  const t = await getTranslations("casier.casier");
  return (
    <>
      <input type="hidden" name="matiereId" value={matiereId} />
      {casier && <input type="hidden" name="id" value={casier.id} />}
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champTitre")}</span>
        <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} defaultValue={casier?.titre ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champConsigne")}</span>
        <textarea name="consigne" rows={3} maxLength={LONGUEUR_MAX_CONSIGNE} defaultValue={casier?.consigne ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1 sm:max-w-xs">
        <span className="field-label">{t("champPourLe")}</span>
        <input type="date" name="pourLe" defaultValue={casier?.pourLe ? dateIso(casier.pourLe) : ""} className="input" />
        <span className="text-xs text-ink-muted">{t("pourLeAide")}</span>
      </label>
      {classes.length > 1 && (
        <fieldset>
          <legend className="field-label mb-1">{t("classes")}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {classes.map((c) => (
              <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                <input type="checkbox" name="classeId" value={c.id} defaultChecked={casier ? casier.classeIds.includes(c.id) : false} />
                {isoler(c.nom)}
              </label>
            ))}
          </div>
          <p className="mt-1 text-xs text-ink-muted">{t("classesAide")}</p>
        </fieldset>
      )}
    </>
  );
}
