import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDateHeure, isoler, nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { rendusDuDevoir } from "@/lib/studio/devoirs";
import { etatDevoir } from "@/lib/studio/devoirs-regles";
import { difficultes, statistiques } from "@/lib/studio/statistiques";
import { DifficultesDevoir } from "@/components/studio/difficultes-devoir";
import { estPageOutillee } from "@/lib/studio/blocs/pages";
import { TableauDevoir } from "@/components/studio/tableau-devoir";
import { ReglagesPageDevoir } from "@/components/studio/reglages-page-devoir";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ""));

/** Page « Rendus » d'un devoir : élèves × statut × note. Seul l'enseignant du cours l'ouvre. */
export default async function RendusPage({ params }: { params: Promise<{ devoir: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ devoir: devoirId }, t, langue] = await Promise.all([params, getTranslations("studio.devoirs"), getLocale()]);
  const donnees = await rendusDuDevoir(etablissementDe(acces), acces.id, devoirId);
  if (!donnees) notFound();
  const { devoir, eleves, contenu, pourStats } = donnees;
  const stats = statistiques(contenu, pourStats, devoir.dateLimite, new Date());
  const nomDe = new Map(eleves.map((e) => [e.id, nomCompletLocalise(langue, e)]));
  const etat = etatDevoir(devoir, new Date());
  const statut = (e: (typeof eleves)[number]) => (!e.copie ? "aucune" : e.copie.statut === "EN_COURS" ? "enCours" : e.copie.statut === "RENDUE" ? "rendue" : "corrigee");
  const COULEUR = { aucune: "badge-neutre", enCours: "badge-attention", rendue: "badge-info", corrigee: "badge-succes" } as const;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/enseignant/studio/devoirs" className="link-muted text-sm">{t("retourDevoirs")}</Link>
        <h1 className="page-title mt-1" dir="auto">{langue === "ar" && devoir.version.titreAr ? devoir.version.titreAr : devoir.version.titre}</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          {nomLocalise(langue, devoir.cours.matiere)} · {isoler(devoir.classe.nom)} · {t(`etats.${etat}`)}
          {devoir.dateLimite && ` · ${t("limite", { date: formaterDateHeure(langue, devoir.dateLimite) })}`}
        </p>
      </div>
      {contenu.some(estPageOutillee) && (
        <>
          <ReglagesPageDevoir devoirId={devoir.id} corrigeVisible={devoir.reglages.corrigeVisible === true} collageAutorise={devoir.reglages.collageAutorise === true} groupe={devoir.reglages.groupe === true} />
          <DifficultesDevoir liste={difficultes(contenu, pourStats)} nomEleve={(id) => nomDe.get(id) ?? ""} />
        </>
      )}
      {devoir.reglages.mode === "devoir" && <TableauDevoir stats={stats} devoirId={devoir.id} nomEleve={(id) => nomDe.get(id) ?? ""} />}
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <caption className="sr-only">{t("rendus")}</caption>
          <thead className="border-b border-space-border text-start text-xs uppercase tracking-widest text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3 text-start">{t("eleve")}</th>
              <th scope="col" className="px-4 py-3 text-start">{t("statut")}</th>
              <th scope="col" className="px-4 py-3 text-start">{t("note")}</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">{t("ouvrir")}</span></th>
            </tr>
          </thead>
          <tbody>
            {eleves.map((e) => {
              const s = statut(e);
              return (
                <tr key={e.id} className="border-b border-space-border/60 last:border-0">
                  <th scope="row" className="px-4 py-3 text-start font-semibold text-ink-primary">{nomCompletLocalise(langue, e)}</th>
                  <td className="px-4 py-3">
                    <span className={COULEUR[s]}>{t(`statuts.${s}`)}</span>
                    {e.copie?.renduLe && <span className="ms-2 text-xs text-ink-muted">{formaterDateHeure(langue, e.copie.renduLe)}</span>}
                  </td>
                  <td className="px-4 py-3 font-semibold text-ink-primary">{e.copie?.note != null && e.copie.noteMax ? `${fmt(e.copie.note)} / ${fmt(e.copie.noteMax)}` : "—"}</td>
                  <td className="px-4 py-3 text-end">
                    {e.copie && <Link href={`/enseignant/studio/devoirs/${devoir.id}/${e.id}`} className="btn-secondary min-h-11">{t(s === "rendue" ? "corriger" : "ouvrir")}</Link>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {eleves.length === 0 && <p className="p-5 text-sm text-ink-secondary">{t("aucunEleve")}</p>}
      </div>
    </div>
  );
}
