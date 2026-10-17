import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDateHeure, isoler, nomLocalise } from "@/i18n/config";
import { devoirsDeLEnseignant } from "@/lib/studio/devoirs";
import { etatDevoir } from "@/lib/studio/devoirs-regles";
import { BoutonsDevoir } from "@/components/studio/boutons-devoir";

/** Les cours du studio donnés aux classes : forme, dates, rendus. `?cours=` : un seul cours. Hors formule : introuvable. */
export default async function DevoirsStudioPage({ searchParams }: { searchParams: Promise<{ cours?: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [t, langue, { cours }] = await Promise.all([getTranslations("studio.devoirs"), getLocale(), searchParams]);
  const devoirs = await devoirsDeLEnseignant(etablissementDe(acces), acces.id, cours?.slice(0, 64) || undefined);
  if (!devoirs) notFound();
  const maintenant = new Date();

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/enseignant/studio" className="link-muted text-sm">{t("retourBibliotheque")}</Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
        {cours && <Link href="/enseignant/studio/devoirs" className="link-muted mt-1 inline-block text-sm">{t("tousLesCours")}</Link>}
      </div>
      {devoirs.length === 0 ? (
        <p className="card p-6 text-sm text-ink-secondary">{t("vide")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {devoirs.map((d) => {
            const etat = etatDevoir(d, maintenant);
            const devoir = d.reglages.mode === "devoir";
            return (
              <li key={d.id} className="card flex flex-wrap items-center gap-4 p-5 animate-fade-in-up">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">{nomLocalise(langue, d.cours.matiere)} · {isoler(d.classe.nom)}</p>
                  <h2 className="section-title mt-0.5" dir="auto">{langue === "ar" && d.cours.titreAr ? d.cours.titreAr : d.cours.titre}</h2>
                  <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-ink-secondary">
                    <span className={devoir ? "badge-info" : "badge-neutre"}>{t(`modes.${d.reglages.mode}`)}</span>
                    <span className={etat === "ouvert" ? "badge-succes" : etat === "aVenir" ? "badge-attention" : "badge-neutre"}>{t(`etats.${etat}`)}</span>
                    <span>{t("ouvertLe", { date: formaterDateHeure(langue, d.ouvertLe) })}</span>
                    {d.dateLimite && <span>{t("limite", { date: formaterDateHeure(langue, d.dateLimite) })}</span>}
                    {d.reglages.dureeMinutes && <span>{t("duree", { n: d.reglages.dureeMinutes })}</span>}
                    <span>{t("version", { n: d.version.numero })}</span>
                  </p>
                  {devoir && <p className="mt-1 text-sm font-semibold text-ink-primary">{t("compte", { rendues: d.rendues, eleves: d.eleves, corrigees: d.corrigees })}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {devoir && <Link href={`/enseignant/studio/devoirs/${d.id}`} className="btn-primary min-h-11">{t("voirRendus")}</Link>}
                  <BoutonsDevoir devoirId={d.id} peutFermer={etat !== "ferme"} peutRetirer={d.commencees === 0} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
