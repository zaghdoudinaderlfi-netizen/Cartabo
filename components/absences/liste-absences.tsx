import { getLocale, getTranslations } from "next-intl/server";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { compterAbsences, formaterHeure } from "@/lib/absences-regles";

type Ligne = {
  id: string;
  type: "ABSENCE" | "RETARD";
  minutes?: number | null;
  statut: "NON_JUSTIFIEE" | "JUSTIFIEE";
  motif: string | null;
  // Sans matière : absence signalée par la vie scolaire, hors appel d'un enseignant.
  appel: { date: Date; heure: number; matiere: { nom: string; nomAr: string } | null };
};

export function EtiquetteType({ type, libelle }: { type: Ligne["type"]; libelle: string }) {
  const couleur = type === "ABSENCE" ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300" : "border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300";
  return <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${couleur}`}>{libelle}</span>;
}

export function EtiquetteStatut({ statut, libelle }: { statut: Ligne["statut"]; libelle: string }) {
  const couleur = statut === "JUSTIFIEE" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300" : "border-space-border text-ink-secondary";
  return <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${couleur}`}>{libelle}</span>;
}

/**
 * Absences et retards d'UN élève, en lecture seule (pages élève et parent).
 * Les lignes sont déjà filtrées par la page, selon le compte connecté.
 */
export async function ListeAbsences({ lignes }: { lignes: Ligne[] }) {
  const [t, langue] = await Promise.all([getTranslations("absences"), getLocale()]);
  const decompte = compterAbsences(lignes);

  return (
    <>
      <dl className="grid grid-cols-3 gap-3 animate-fade-in-up">
        {(["absences", "retards", "nonJustifiees"] as const).map((cle) => (
          <div key={cle} className="card p-4 text-center">
            <dd className="font-heading text-3xl font-extrabold text-ink-primary">{decompte[cle]}</dd>
            <dt className="mt-1 text-xs text-ink-secondary">{t(`decompte.${cle}`)}</dt>
          </div>
        ))}
      </dl>

      <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
        {lignes.length === 0 ? (
          <p className="text-sm text-ink-muted">{t("aucune")}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-space-border">
            {lignes.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <EtiquetteType type={l.type} libelle={l.type === "RETARD" && l.minutes ? `${t(`types.${l.type}`)} · ${l.minutes} ${t("appel.min")}` : t(`types.${l.type}`)} />
                <span className="text-sm text-ink-primary">
                  {formaterDate(langue, l.appel.date)} · <span dir="ltr">{formaterHeure(l.appel.heure)}</span> · {l.appel.matiere ? nomLocalise(langue, l.appel.matiere) : t("sansMatiere")}
                </span>
                {l.type === "ABSENCE" && (
                  <span className="ms-auto">
                    <EtiquetteStatut statut={l.statut} libelle={t(`statuts.${l.statut}`)} />
                  </span>
                )}
                {l.motif && (
                  <p className="basis-full text-xs text-ink-secondary" dir="auto">
                    {t("motif")} : {l.motif}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
