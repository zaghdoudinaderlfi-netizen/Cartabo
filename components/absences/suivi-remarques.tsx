import { getLocale, getTranslations } from "next-intl/server";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { listerClassesDuSuivi, listerRemarques, type FiltreRemarques } from "@/lib/absences";
import { TYPES_REMARQUE, formaterHeure, type TypeRemarque } from "@/lib/absences-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { reglerRemarquesNotifieesAction } from "@/app/(espace)/absences-actions";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { EtiquetteRemarque } from "./liste-remarques";

const LIMITE = 200;

export type RechercheRemarques = { type?: string; classe?: string };

/**
 * Punitions, exclusions, dispenses, observations et encouragements notés aux
 * appels de l'établissement, sans ouvrir chaque feuille. Commun à la vie
 * scolaire et à la direction : la page appelle sa garde de rôle AVANT de rendre
 * ce composant, et lui passe l'accès obtenu. Lecture seule : une remarque se
 * corrige sur la feuille d'appel. Pour la direction seulement, `notifiees`
 * ajoute le réglage des remarques dont les parents sont prévenus.
 */
export async function SuiviRemarques({ acces, recherche, notifiees }: { acces: Acces; recherche: RechercheRemarques; notifiees?: TypeRemarque[] }) {
  const etablissementId = etablissementDe(acces);
  const [t, langue, classes] = await Promise.all([getTranslations("absences"), getLocale(), listerClassesDuSuivi(etablissementId)]);

  // Les filtres viennent de l'adresse : seules des valeurs connues sont retenues.
  const filtre: FiltreRemarques = {
    type: TYPES_REMARQUE.find((x) => x === recherche.type),
    classeId: classes.find((c) => c.id === recherche.classe)?.id,
  };
  const lignes = await listerRemarques(etablissementId, filtre);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("remarques.titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("remarques.suiviIntro")}</p>
      </div>

      {notifiees && (
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{t("remarques.reglage.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("remarques.reglage.intro")}</p>
          <fieldset disabled={acces.isDemo} className="contents">
            <FormulaireAction action={reglerRemarquesNotifieesAction} className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {TYPES_REMARQUE.map((type) => (
                  <label key={type} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                    <input type="checkbox" name={`notifier-${type}`} value="1" defaultChecked={notifiees.includes(type)} className="h-4 w-4" />
                    {t(`remarques.types.${type}`)}
                  </label>
                ))}
              </div>
              <p className="text-xs text-ink-muted">{t("remarques.reglage.aide")}</p>
              <div>
                <button type="submit" className="btn-primary">{t("remarques.reglage.enregistrer")}</button>
              </div>
            </FormulaireAction>
          </fieldset>
        </section>
      )}

      <form method="get" className="card grid gap-3 p-4 animate-fade-in-up sm:grid-cols-3" aria-label={t("suivi.filtres")}>
        <select name="type" defaultValue={filtre.type ?? ""} className="input" aria-label={t("remarques.tousTypes")}>
          <option value="">{t("remarques.tousTypes")}</option>
          {TYPES_REMARQUE.map((x) => (
            <option key={x} value={x}>{t(`remarques.types.${x}`)}</option>
          ))}
        </select>
        <select name="classe" defaultValue={filtre.classeId ?? ""} className="input" aria-label={t("suivi.toutesClasses")}>
          <option value="">{t("suivi.toutesClasses")}</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{isoler(c.nom)}</option>
          ))}
        </select>
        <button type="submit" className="btn-secondary">{t("suivi.filtrer")}</button>
      </form>

      <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        {lignes.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("remarques.aucuneSuivi")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {lignes.map((l) => (
              <li key={l.id} className="flex flex-col gap-1 py-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-ink-primary">{nomCompletLocalise(langue, l.eleve)}</span>
                  <span className="text-sm text-ink-secondary">{isoler(l.appel.classe.nom)}</span>
                  <EtiquetteRemarque type={l.type} libelle={t(`remarques.types.${l.type}`)} />
                </div>
                <p className="text-sm text-ink-secondary">
                  {formaterDate(langue, l.appel.date)} · <span dir="ltr">{formaterHeure(l.appel.heure)}</span> · {l.appel.matiere ? nomLocalise(langue, l.appel.matiere) : t("sansMatiere")}
                </p>
                {l.texte && (
                  <p className="text-sm text-ink-primary" dir="auto">
                    {l.texte}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        {lignes.length >= LIMITE && <p className="mt-4 text-xs text-ink-muted">{t("suivi.limite", { n: LIMITE })}</p>}
      </section>
    </div>
  );
}
