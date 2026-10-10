"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Hand, Users, Video } from "lucide-react";
import { RAFRAICHISSEMENT_MS, type EtatDuCours } from "@/lib/direct-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { baisserMainsAction, terminerCoursAction } from "@/app/(espace)/enseignant/direct-actions";

type Eleve = { id: string; nom: string };

const PASTILLE = { enLigne: "badge-succes", rejoint: "badge-info", absent: "badge-neutre" } as const;

/**
 * Suivi d'un cours en direct par son enseignant : qui a rejoint le cours, qui
 * est en ligne, et les mains levées dans l'ordre. L'écran se met à jour tout
 * seul ; il se recharge quand le cours est terminé.
 */
export function SuiviDirect({ coursId, eleves, initial, lienVisio, depuis }: { coursId: string; eleves: Eleve[]; initial: EtatDuCours; lienVisio: string | null; /** Heure d'ouverture, déjà mise en forme. */ depuis: string }) {
  const t = useTranslations("direct");
  const router = useRouter();
  const [etat, setEtat] = useState(initial);

  useEffect(() => {
    let actif = true;
    async function relire() {
      if (document.hidden) return;
      const reponse = await fetch(`/api/direct/${coursId}`, { cache: "no-store" }).catch(() => null);
      if (!actif || !reponse) return;
      // Cours terminé, ou qui n'est plus à lui : la page se recharge et le dit.
      if (!reponse.ok) return router.refresh();
      const suivant: EtatDuCours = await reponse.json();
      if (!actif) return;
      setEtat(suivant);
      if (!suivant.enCours) router.refresh();
    }
    const minuterie = setInterval(relire, RAFRAICHISSEMENT_MS);
    document.addEventListener("visibilitychange", relire);
    return () => {
      actif = false;
      clearInterval(minuterie);
      document.removeEventListener("visibilitychange", relire);
    };
  }, [coursId, router]);

  async function baisser(eleveId: string | null) {
    // La main disparaît tout de suite ; la prochaine lecture confirme.
    setEtat((e) => ({ ...e, mains: eleveId ? e.mains.filter((id) => id !== eleveId) : [] }));
    await baisserMainsAction(coursId, eleveId);
  }

  const nom = (id: string) => eleves.find((e) => e.id === id)?.nom ?? "";
  const rejoints = eleves.filter((e) => etat.presences[e.id]).length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge-succes h-8 gap-2 px-2">
          <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
          {t("enDirect")}
        </span>
        <span className="text-sm text-ink-secondary">{t.rich("depuis", { heure: depuis, h: (c) => <span dir="ltr">{c}</span> })}</span>
        <span className="flex-1" />
        {lienVisio && (
          <a href={lienVisio} target="_blank" rel="noopener noreferrer" className="btn-secondary">
            <Video className="h-4 w-4" aria-hidden />
            {t("ouvrirSalle")}
          </a>
        )}
        <FormulaireAction action={terminerCoursAction} confirmation={t("confirmerFin")}>
          <input type="hidden" name="coursId" value={coursId} />
          <button type="submit" className="btn-secondary">{t("terminer")}</button>
        </FormulaireAction>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 [&>*]:min-w-0">
        <section aria-live="polite">
          <div className="mb-2 flex items-center gap-2">
            <Hand className="h-5 w-5 text-mod-absences" strokeWidth={1.75} aria-hidden />
            <h3 className="flex-1 font-bold text-ink-primary">{t("mains.titre")}</h3>
            {etat.mains.length > 1 && <button type="button" className="link-muted text-sm" onClick={() => baisser(null)}>{t("mains.toutBaisser")}</button>}
          </div>
          {etat.mains.length === 0 ? (
            <p className="text-sm text-ink-secondary">{t("mains.aucune")}</p>
          ) : (
            <ol className="flex flex-col divide-y divide-space-border">
              {etat.mains.map((id, i) => (
                <li key={id} className="flex items-center gap-3 py-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mod-absences-fond text-sm font-bold text-mod-absences" dir="ltr">{i + 1}</span>
                  <span className="min-w-0 flex-1 font-bold text-ink-primary">{nom(id)}</span>
                  <button type="button" className="btn-secondary" aria-label={t("mains.baisserDe", { nom: nom(id) })} onClick={() => baisser(id)}>{t("mains.baisser")}</button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section>
          <div className="mb-2 flex items-center gap-2">
            <Users className="h-5 w-5 text-mod-cours" strokeWidth={1.75} aria-hidden />
            <h3 className="flex-1 font-bold text-ink-primary">{t("presences.titre")}</h3>
            <p className="text-sm text-ink-secondary" aria-live="polite">{t("presences.compte", { n: rejoints, total: eleves.length })}</p>
          </div>
          {eleves.length === 0 ? (
            <p className="text-sm text-ink-secondary">{t("presences.aucunEleve")}</p>
          ) : (
            <ul className="flex max-h-96 flex-col divide-y divide-space-border overflow-y-auto">
              {eleves.map((e) => {
                const presence: keyof typeof PASTILLE = e.id in etat.presences ? etat.presences[e.id] : "absent";
                return (
                  <li key={e.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className={`min-w-0 flex-1 ${presence === "absent" ? "text-ink-secondary" : "text-ink-primary"}`}>{e.nom}</span>
                    <span className={`${PASTILLE[presence]} shrink-0`}>{t(`presences.${presence}`)}</span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-ink-muted">{t("presences.aide")}</p>
        </section>
      </div>
    </div>
  );
}
