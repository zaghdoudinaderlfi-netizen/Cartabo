import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CalendarX2, GraduationCap, NotebookPen } from "lucide-react";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { compterAbsences } from "@/lib/absences-regles";
import type { listerAbsencesDeLEleve } from "@/lib/absences";
import type { lireCahierDeLEleve } from "@/lib/cahier";
import type { listerNotesDeLEleve } from "@/lib/notes";
import { Bloc, Chiffre } from "@/components/tableau/bloc";

const nombre = (langue: string, valeur: number) => new Intl.NumberFormat(langue === "ar" ? "ar-TN" : "fr-FR", { maximumFractionDigits: 2, numberingSystem: "latn" }).format(valeur);

/**
 * Les trois blocs du suivi d'un élève : travail à faire, dernières notes,
 * absences. Les données viennent des lectures de l'élève ou du parent
 * (lib/cahier.ts, lib/notes.ts, lib/absences.ts), qui portent les contrôles
 * d'accès : ce composant ne lit rien lui-même.
 */
export async function SuiviEleve({
  cahier,
  notes,
  absences,
  liens,
}: {
  cahier: Awaited<ReturnType<typeof lireCahierDeLEleve>>;
  notes: Awaited<ReturnType<typeof listerNotesDeLEleve>>;
  absences: Awaited<ReturnType<typeof listerAbsencesDeLEleve>>;
  /** Pages de détail : cahier, notes, absences. */
  liens: { cahier: string; notes: string; absences: string };
}) {
  const [t, langue] = await Promise.all([getTranslations("tableau.eleve"), getLocale()]);
  const travaux = (cahier?.travaux ?? []).slice(0, 5);
  const dernieres = notes.filter((n) => n.absent || n.valeur !== null).slice(0, 5);
  const decompte = compterAbsences(absences);

  return (
    <>
      <Bloc titre={t("travail.titre")} icone={NotebookPen} module="cahier">
        {travaux.length === 0 ? (
          <p className="flex-1 text-sm text-ink-secondary">{t("travail.vide")}</p>
        ) : (
          <ul className="flex flex-1 flex-col divide-y divide-space-border">
            {travaux.map((x) => (
              <li key={x.id} className="py-2">
                <p className="text-xs font-bold text-ink-secondary">
                  {t("travail.pourLe", { date: formaterDate(langue, x.pourLe) })} · {nomLocalise(langue, x.seance.matiere)}
                </p>
                <p className="line-clamp-2 text-sm text-ink-primary" dir="auto">{x.description}</p>
              </li>
            ))}
          </ul>
        )}
        <Link href={liens.cahier} className="link-muted mt-3 text-sm">{t("travail.tout")}</Link>
      </Bloc>

      <Bloc titre={t("notes.titre")} icone={GraduationCap} module="notes">
        {dernieres.length === 0 ? (
          <p className="flex-1 text-sm text-ink-secondary">{t("notes.vide")}</p>
        ) : (
          <ul className="flex flex-1 flex-col divide-y divide-space-border">
            {dernieres.map((n) => (
              <li key={n.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink-primary">{nomLocalise(langue, n.evaluation.matiere)}</p>
                  <p className="truncate text-xs text-ink-muted"><span dir="auto">{n.evaluation.titre}</span> · {formaterDate(langue, n.evaluation.date)}</p>
                </div>
                {n.absent || n.valeur === null ? (
                  <span className="badge-neutre h-7 px-2">{t("notes.absent")}</span>
                ) : (
                  <span dir="ltr" className="font-heading text-lg font-extrabold text-ink-primary">
                    {nombre(langue, n.valeur)}<span className="text-sm font-normal text-ink-muted"> / {nombre(langue, n.evaluation.bareme)}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <Link href={liens.notes} className="link-muted mt-3 text-sm">{t("notes.tout")}</Link>
      </Bloc>

      <Bloc titre={t("absences.titre")} icone={CalendarX2} module="absences">
        <div className="grid flex-1 grid-cols-3 content-start gap-2">
          <Chiffre valeur={decompte.absences} libelle={t("absences.absences")} />
          <Chiffre valeur={decompte.retards} libelle={t("absences.retards")} />
          <Chiffre valeur={decompte.nonJustifiees} libelle={t("absences.nonJustifiees")} alerte />
        </div>
        <Link href={liens.absences} className="link-muted mt-3 text-sm">{t("absences.tout")}</Link>
      </Bloc>
    </>
  );
}
