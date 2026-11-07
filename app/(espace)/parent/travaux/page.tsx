import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDateHeure, isoler, nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { outilsAvancesOuverts } from "@/lib/tableau-de-bord";
import { devoirsDesEnfants } from "@/lib/studio/devoirs";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ""));

/** Les travaux du Studio donnés aux classes des enfants : à faire, rendus, corrigés (note et commentaire). Lecture seule. */
export default async function TravauxParentPage() {
  const acces = await exigerRole("PARENT");
  const etablissementId = etablissementDe(acces);
  if (!(await outilsAvancesOuverts(etablissementId))) notFound();
  const [t, tl, tp, langue, enfants] = await Promise.all([
    getTranslations("parentTravaux"),
    getTranslations("studio.lecteur"),
    getTranslations("tableau.parent"),
    getLocale(),
    devoirsDesEnfants(etablissementId, acces.id),
  ]);
  const maintenant = new Date();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      {enfants.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{tp("aucunEnfant")}</p>}
      {enfants.map(({ eleve, devoirs }) => {
        const aFaire = devoirs.filter((d) => d.reglages.mode === "devoir" && d.etat === "ouvert" && (!d.copie || d.copie.statut === "EN_COURS")).length;
        return (
          <section key={eleve.id} aria-labelledby={`enfant-${eleve.id}`} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`enfant-${eleve.id}`} className="section-title">
                {nomCompletLocalise(langue, eleve)}
                {eleve.classe && <span className="font-normal text-ink-secondary"> · {isoler(eleve.classe.nom)}</span>}
              </h2>
              {aFaire > 0 && <span className="badge-attention">{t("aFaire", { n: aFaire })}</span>}
            </div>
            {devoirs.length === 0 ? (
              <p className="card p-5 text-sm text-ink-secondary">{t("aucun")}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {devoirs.map((d) => {
                  const devoir = d.reglages.mode === "devoir";
                  const enRetard = devoir && !!d.dateLimite && d.dateLimite < maintenant && (!d.copie || d.copie.statut === "EN_COURS");
                  const statut = !devoir
                    ? { cle: "aLire", couleur: "badge-info" }
                    : d.copie?.statut === "CORRIGEE"
                      ? { cle: "corrige", couleur: "badge-succes" }
                      : d.copie?.statut === "RENDUE"
                        ? { cle: "rendu", couleur: "badge-info" }
                        : enRetard
                          ? { cle: "nonRendu", couleur: "badge-erreur" }
                          : { cle: d.copie ? "commence" : "aFaire", couleur: "badge-attention" };
                  return (
                    <li key={d.id} className="card flex flex-col gap-2 p-5">
                      <div className="flex flex-wrap items-start gap-3">
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold uppercase tracking-widest text-ink-muted">{nomLocalise(langue, d.cours.matiere)} · {nomCompletLocalise(langue, d.cours.enseignant)}</span>
                          <span className="mt-0.5 block font-heading text-lg font-bold text-ink-primary" dir="auto">{langue === "ar" && d.version.titreAr ? d.version.titreAr : d.version.titre}</span>
                          {d.dateLimite && <span className="block text-sm text-ink-secondary">{tl("pourLe", { date: formaterDateHeure(langue, d.dateLimite) })}</span>}
                          {d.copie?.renduLe && <span className="block text-sm text-ink-secondary">{t("renduLe", { date: formaterDateHeure(langue, d.copie.renduLe) })}</span>}
                        </span>
                        <span className="flex flex-col items-end gap-1">
                          <span className={statut.couleur}>{t(`statuts.${statut.cle}`)}</span>
                          {d.copie?.note != null && d.copie.noteMax ? <span className="text-sm font-bold text-ink-primary" dir="ltr">{fmt(d.copie.note)} / {fmt(d.copie.noteMax)}</span> : null}
                        </span>
                      </div>
                      {d.copie?.commentaire && (
                        <p className="rounded-xl bg-space-surface2 p-3 text-sm text-ink-primary" dir="auto">
                          <span className="font-bold">{t("commentaire")} </span>
                          {d.copie.commentaire}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      <p className="text-xs text-ink-muted">{t("aide")}</p>
    </div>
  );
}
