import { getLocale, getTranslations } from "next-intl/server";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { formaterNote } from "@/lib/notes-regles";

type Noms = { nom: string; nomAr: string | null };
type Ligne = {
  id: string;
  valeur: number | null;
  absent: boolean;
  evaluation: { titre: string; date: Date; bareme: number; matiere: Noms & { id: string }; periode: Noms & { id: string; ordre: number } };
};

/**
 * Notes d'UN élève, en lecture seule (pages élève et parent), par trimestre
 * puis par matière. Les lignes sont déjà filtrées par la page, selon le compte
 * connecté. Aucune moyenne n'est affichée.
 */
export async function ListeNotes({ lignes }: { lignes: Ligne[] }) {
  const [t, langue] = await Promise.all([getTranslations("notes"), getLocale()]);

  if (lignes.length === 0) {
    return <p className="card animate-fade-in-up p-6 text-sm text-ink-muted">{t("eleve.aucune")}</p>;
  }

  // Trimestre le plus récent d'abord ; dans un trimestre, les matières par nom.
  const periodes = [...new Map(lignes.map((l) => [l.evaluation.periode.id, l.evaluation.periode])).values()].sort((a, b) => b.ordre - a.ordre);

  return (
    <>
      {periodes.map((p) => {
        const duTrimestre = lignes.filter((l) => l.evaluation.periode.id === p.id);
        const matieres = [...new Map(duTrimestre.map((l) => [l.evaluation.matiere.id, l.evaluation.matiere])).values()].sort((a, b) =>
          nomLocalise(langue, a).localeCompare(nomLocalise(langue, b), langue)
        );
        return (
          <section key={p.id} className="card animate-fade-in-up p-6">
            <h2 className="section-title mb-4">{nomLocalise(langue, p)}</h2>
            <div className="flex flex-col gap-4">
              {matieres.map((m) => (
                <div key={m.id}>
                  <h3 className="eyebrow mb-1">{nomLocalise(langue, m)}</h3>
                  <ul className="flex flex-col divide-y divide-space-border">
                    {duTrimestre
                      .filter((l) => l.evaluation.matiere.id === m.id)
                      .map((l) => (
                        <li key={l.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                          <span className="min-w-0 flex-1 text-sm text-ink-primary" dir="auto">{l.evaluation.titre}</span>
                          <span className="text-xs text-ink-muted">{formaterDate(langue, l.evaluation.date)}</span>
                          {l.valeur !== null ? (
                            <span className="font-heading text-lg font-bold text-ink-primary" dir="ltr">
                              {formaterNote(l.valeur)} <span className="text-sm font-normal text-ink-muted">/ {formaterNote(l.evaluation.bareme)}</span>
                            </span>
                          ) : (
                            <span className="text-sm font-semibold text-ink-secondary">{t("absent")}</span>
                          )}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );
      })}
      <p className="text-xs text-ink-muted">{t("sansMoyenne")}</p>
    </>
  );
}
