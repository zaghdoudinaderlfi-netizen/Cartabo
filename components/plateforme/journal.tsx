import { getTranslations } from "next-intl/server";
import { ACTIONS_JOURNAL, type ActionJournal } from "@/lib/plateforme-regles";

type Ligne = { id: string; createdAt: Date; acteurNom: string; action: string; etablissementNom: string | null; cible: string | null };

const dateHeure = (langue: string, date: Date) =>
  new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tunis" }).format(date);

/** Lignes du journal de la console : qui a fait quoi, quand, sur quel établissement. */
export async function LignesJournal({ lignes, langue, avecEtablissement = false }: { lignes: Ligne[]; langue: string; avecEtablissement?: boolean }) {
  const t = await getTranslations("plateforme.journal");
  if (lignes.length === 0) return <p className="text-sm text-ink-muted">{t("vide")}</p>;

  return (
    <ul className="flex flex-col divide-y divide-space-border">
      {lignes.map((l) => (
        <li key={l.id} className="flex flex-col gap-0.5 py-2 text-sm">
          <span className="font-semibold text-ink-primary">
            {(ACTIONS_JOURNAL as readonly string[]).includes(l.action) ? t(`actions.${l.action as ActionJournal}`) : l.action}
            {avecEtablissement && l.etablissementNom && <span className="font-normal text-ink-secondary" dir="auto"> · {l.etablissementNom}</span>}
          </span>
          <span className="text-xs text-ink-muted">
            {dateHeure(langue, l.createdAt)} · <span dir="auto">{l.acteurNom}</span>
            {l.cible && <> · <span dir="ltr">{l.cible}</span></>}
          </span>
        </li>
      ))}
    </ul>
  );
}
