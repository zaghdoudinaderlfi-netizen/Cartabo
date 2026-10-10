import { getTranslations } from "next-intl/server";
import { isoler } from "@/i18n/config";
import { CRITERES_MAX, LONGUEUR_MAX_CONSIGNE, LONGUEUR_MAX_CRITERE, LONGUEUR_MAX_TITRE, POIDS_MAX, type Critere } from "@/lib/oral-regles";

/** Champs d'une grille d'oral : titre, consigne, critères, classes. À placer dans un FormulaireAction relié à enregistrerGrilleAction. */
export async function ChampsGrille({ matiereId, classes, grille }: { matiereId: string; classes: { id: string; nom: string }[]; grille?: { id: string; titre: string; consigne: string; criteres: Critere[]; classeIds: string[]; /** Un élève est déjà évalué : les critères ne changent plus. */ figee: boolean } }) {
  const t = await getTranslations("oral.grille");
  const lignes: (Critere | null)[] = grille?.figee ? grille.criteres : Array.from({ length: CRITERES_MAX }, (_, i) => grille?.criteres[i] ?? null);
  return (
    <>
      <input type="hidden" name="matiereId" value={matiereId} />
      {grille && <input type="hidden" name="id" value={grille.id} />}
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champTitre")}</span>
        <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} defaultValue={grille?.titre ?? ""} className="input" dir="auto" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="field-label">{t("champConsigne")}</span>
        <textarea name="consigne" rows={2} maxLength={LONGUEUR_MAX_CONSIGNE} defaultValue={grille?.consigne ?? ""} className="input" dir="auto" />
      </label>
      <fieldset>
        <legend className="field-label mb-1">{t("criteres")}</legend>
        {grille?.figee ? (
          <>
            <ul className="flex flex-col gap-1 text-sm text-ink-primary">
              {grille.criteres.map((c) => (
                <li key={c.id} className="flex flex-wrap items-baseline gap-x-2">
                  <input type="hidden" name="critereId" value={c.id} />
                  <input type="hidden" name="critereNom" value={c.nom} />
                  <input type="hidden" name="criterePoids" value={c.poids} />
                  <span dir="auto">{c.nom}</span>
                  <span className="text-xs text-ink-muted">{t("poids", { n: c.poids })}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-ink-muted">{t("criteresFiges")}</p>
          </>
        ) : (
          <>
            <div className="flex flex-col gap-2">
              {lignes.map((c, i) => (
                <div key={c?.id ?? i} className="flex items-center gap-2">
                  <input type="hidden" name="critereId" value={c?.id ?? ""} />
                  <input name="critereNom" maxLength={LONGUEUR_MAX_CRITERE} defaultValue={c?.nom ?? ""} aria-label={t("champCritere", { n: i + 1 })} placeholder={t("champCritere", { n: i + 1 })} className="input min-w-0 flex-1" dir="auto" />
                  <input name="criterePoids" type="number" min={1} max={POIDS_MAX} step={1} defaultValue={c?.poids ?? ""} aria-label={t("champPoids", { n: i + 1 })} placeholder="1" className="input w-20 shrink-0" />
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-ink-muted">{t("criteresAide", { n: CRITERES_MAX, max: POIDS_MAX })}</p>
          </>
        )}
      </fieldset>
      {classes.length > 1 && (
        <fieldset>
          <legend className="field-label mb-1">{t("classes")}</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {classes.map((c) => (
              <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                <input type="checkbox" name="classeId" value={c.id} defaultChecked={grille ? grille.classeIds.includes(c.id) : false} />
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
