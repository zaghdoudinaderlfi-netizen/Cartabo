import { getLocale, getTranslations } from "next-intl/server";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { TYPES_REMARQUE, compterRemarques, formaterHeure, type TypeRemarque } from "@/lib/absences-regles";

type Ligne = {
  id: string;
  type: TypeRemarque;
  texte: string;
  appel: { date: Date; heure: number; matiere: { nom: string; nomAr: string } | null };
};

const COULEURS: Record<TypeRemarque, string> = {
  PUNITION: "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300",
  EXCLUSION: "border-red-700/50 bg-red-700/15 text-red-700 dark:text-red-300",
  DISPENSE: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  OBSERVATION: "border-space-border text-ink-secondary",
  ENCOURAGEMENT: "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
};

export function EtiquetteRemarque({ type, libelle }: { type: TypeRemarque; libelle: string }) {
  return <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${COULEURS[type]}`}>{libelle}</span>;
}

/**
 * Punitions, exclusions, dispenses, observations et encouragements d'UN élève,
 * notés à l'appel, en lecture seule (pages élève et parent). Les lignes sont
 * déjà filtrées par la page, selon le compte connecté.
 */
export async function ListeRemarques({ lignes }: { lignes: Ligne[] }) {
  const [t, langue] = await Promise.all([getTranslations("absences"), getLocale()]);
  const decompte = compterRemarques(lignes);

  return (
    <section id="remarques" className="card scroll-mt-24 animate-fade-in-up p-6 [animation-delay:120ms]">
      <h2 className="section-title mb-1">{t("remarques.titre")}</h2>
      <p className="mb-4 text-sm text-ink-secondary">{t("remarques.intro")}</p>
      {lignes.length === 0 ? (
        <p className="text-sm text-ink-muted">{t("remarques.aucune")}</p>
      ) : (
        <>
          <ul className="mb-4 flex flex-wrap gap-2" aria-label={t("remarques.decompte")}>
            {TYPES_REMARQUE.filter((type) => decompte[type] > 0).map((type) => (
              <li key={type}>
                <EtiquetteRemarque type={type} libelle={`${t(`remarques.types.${type}`)} · ${decompte[type]}`} />
              </li>
            ))}
          </ul>
          <ul className="flex flex-col divide-y divide-space-border">
            {lignes.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <EtiquetteRemarque type={l.type} libelle={t(`remarques.types.${l.type}`)} />
                <span className="text-sm text-ink-primary">
                  {formaterDate(langue, l.appel.date)} · <span dir="ltr">{formaterHeure(l.appel.heure)}</span> · {l.appel.matiere ? nomLocalise(langue, l.appel.matiere) : t("sansMatiere")}
                </span>
                {l.texte && (
                  <p className="basis-full text-sm text-ink-secondary" dir="auto">
                    {l.texte}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
