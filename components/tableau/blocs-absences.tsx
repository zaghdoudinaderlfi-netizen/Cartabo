import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarCheck2, CalendarX2 } from "lucide-react";
import { formaterDate, isoler } from "@/i18n/config";
import { compterAbsencesAJustifier, listerAbsences } from "@/lib/absences";
import { aujourdHui } from "@/lib/absences-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { Bloc, Chiffre } from "@/components/tableau/bloc";

/**
 * Deux blocs du suivi des absences de l'établissement : celles qui attendent
 * une justification, et le décompte du jour par classe. Pour la vie scolaire
 * et la direction ; la page appelle sa garde de rôle AVANT de rendre ce composant.
 */
export async function BlocsAbsences({ etablissementId, base }: { etablissementId: string; /** « /vie-scolaire/absences » ou « /direction/absences ». */ base: string }) {
  const jour = aujourdHui();
  const [t, langue, aJustifier, enAttente, recentes] = await Promise.all([
    getTranslations("tableau.vie"),
    getLocale(),
    compterAbsencesAJustifier(etablissementId),
    listerAbsences(etablissementId, { statut: "NON_JUSTIFIEE", type: "ABSENCE" }),
    listerAbsences(etablissementId),
  ]);
  // Les 200 lignes les plus récentes couvrent la journée en cours.
  const duJour = recentes.filter((a) => a.appel.date.getTime() === jour.getTime());
  const parClasse = new Map<string, { nom: string; absences: number; retards: number }>();
  for (const a of duJour) {
    const ligne = parClasse.get(a.appel.classe.id) ?? { nom: a.appel.classe.nom, absences: 0, retards: 0 };
    if (a.type === "ABSENCE") ligne.absences++;
    else ligne.retards++;
    parClasse.set(a.appel.classe.id, ligne);
  }
  const filtre = `${base}?statut=NON_JUSTIFIEE&type=ABSENCE`;

  return (
    <>
      <Bloc titre={t("aJustifier.titre")} icone={CalendarX2} module="absences" className="lg:col-span-2">
        {aJustifier === 0 ? (
          <p className="flex-1 text-sm text-ink-secondary">{t("aJustifier.vide")}</p>
        ) : (
          <>
            <p className="-mt-2 mb-2 text-sm font-bold text-erreur-texte">{t("aJustifier.nombre", { n: aJustifier })}</p>
            <ul className="flex flex-1 flex-col divide-y divide-space-border">
              {enAttente.slice(0, 5).map((a) => (
                <li key={a.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                  <span className="font-bold text-ink-primary">{nomCompletLocalise(langue, a.eleve)}</span>
                  <span className="text-sm text-ink-secondary">{isoler(a.appel.classe.nom)}</span>
                  <span className="ms-auto text-xs text-ink-muted">{formaterDate(langue, a.appel.date)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <Link href={filtre} className="link-muted mt-3 text-sm">{t("aJustifier.tout")}</Link>
      </Bloc>

      <Bloc titre={t("jour.titre")} icone={CalendarCheck2} module="absences">
        <p className="-mt-2 mb-3 text-sm text-ink-secondary">{formaterDate(langue, jour)}</p>
        <div className="grid grid-cols-2 gap-2">
          <Chiffre valeur={duJour.filter((a) => a.type === "ABSENCE").length} libelle={t("jour.absences")} />
          <Chiffre valeur={duJour.filter((a) => a.type === "RETARD").length} libelle={t("jour.retards")} />
        </div>
        {parClasse.size === 0 ? (
          <p className="mt-3 text-sm text-ink-secondary">{t("jour.vide")}</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-space-border text-sm">
            {[...parClasse.entries()].map(([id, c]) => (
              <li key={id} className="flex items-center gap-3 py-1.5">
                <Link href={`${base}?classe=${id}`} className="flex-1 font-bold text-ink-primary hover:underline">{isoler(c.nom)}</Link>
                <span className="text-ink-secondary">{c.absences} · {c.retards}</span>
              </li>
            ))}
          </ul>
        )}
      </Bloc>
    </>
  );
}
