import "server-only";
import { getTranslations } from "next-intl/server";
import { aujourdHui } from "@/lib/absences-regles";
import { joursSansCoursEntre, lireCalendrier } from "@/lib/calendrier";
import { ajouterJours, jourIso, lundiDe, sansCoursLe, semaineDemandee, semainesDeLAnnee, type Semaine } from "@/lib/calendrier-regles";

/**
 * Semaine affichée par un emploi du temps : celle de l'adresse (« ?semaine=
 * AAAA-MM-JJ »), sinon celle du jour. Rend son lundi, les semaines de l'année
 * pour la barre, et les jours sans cours de la semaine avec leur mot
 * (« Férié », « Vacances »).
 */
export async function preparerSemaine(etablissementId: string, valeur: unknown) {
  const jour = aujourdHui();
  const lundi = semaineDemandee(valeur, jour);
  const samedi = ajouterJours(lundi, 5);
  const [t, calendrier, jours] = await Promise.all([getTranslations("calendrier"), lireCalendrier(etablissementId), joursSansCoursEntre(etablissementId, lundi, samedi)]);

  const sansCours: Record<number, string> = {};
  for (let i = 0; i < 6; i++) {
    const j = sansCoursLe(ajouterJours(lundi, i), jours);
    if (j) sansCours[i + 1] = t(`mots.${j.type}`);
  }
  const semaines: Semaine[] = calendrier ? semainesDeLAnnee(calendrier.annee, calendrier.jours) : [];
  const courante = lundi.getTime() === lundiDe(jour).getTime();
  return {
    lundi,
    jour,
    /** Semaine du jour : le jour courant est mis en avant. */
    courante,
    /** Jour à mettre en avant (1 = lundi), seulement dans la semaine du jour. */
    aujourdHui: courante ? jourIso(jour) : undefined,
    semaines,
    sansCours,
    jourFerme: t("mots.FERIE"),
  };
}
