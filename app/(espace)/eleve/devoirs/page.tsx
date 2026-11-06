import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDateHeure, nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { devoirsDeLEleve } from "@/lib/studio/devoirs";
import { fichesDeLEleve } from "@/lib/fiches-interactives";
import { OngletsEleve } from "@/components/direct/onglets-eleve";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ""));

/** Les cours et travaux donnés à la classe de l'élève dans le studio. */
export default async function DevoirsElevePage() {
  const acces = await exigerRole("ELEVE");
  const [t, langue, devoirs, anciens] = await Promise.all([getTranslations("studio.lecteur"), getLocale(), devoirsDeLEleve(etablissementDe(acces), acces.id), fichesDeLEleve(etablissementDe(acces), acces.id)]);

  const statut = (d: (typeof devoirs)[number]) => {
    if (d.reglages.mode === "lecture") return { cle: "aLire", couleur: "badge-info" };
    if (d.copie?.statut === "CORRIGEE") return { cle: "corrige", couleur: "badge-succes" };
    if (d.copie?.statut === "RENDUE") return { cle: "rendu", couleur: "badge-info" };
    if (d.etat === "ferme") return { cle: "ferme", couleur: "badge-neutre" };
    return { cle: d.copie ? "commence" : "aFaire", couleur: "badge-attention" };
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <OngletsEleve actif="travaux" />
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("liste")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("listeIntro")}</p>
      </div>
      {devoirs.length === 0 ? (
        <p className="card p-6 text-sm text-ink-secondary">{t("aucun")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {devoirs.map((d) => {
            const s = statut(d);
            return (
              <li key={d.id}>
                <Link href={`/eleve/devoirs/${d.id}`} className="card flex flex-wrap items-center gap-3 p-5 transition-colors hover:border-vert/50 hover:bg-sauge/40">
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold uppercase tracking-widest text-ink-muted">{nomLocalise(langue, d.cours.matiere)} · {nomCompletLocalise(langue, d.cours.enseignant)}</span>
                    <span className="mt-0.5 block font-heading text-lg font-bold text-ink-primary" dir="auto">{langue === "ar" && d.version.titreAr ? d.version.titreAr : d.version.titre}</span>
                    {d.dateLimite && <span className="block text-sm text-ink-secondary">{t("pourLe", { date: formaterDateHeure(langue, d.dateLimite) })}</span>}
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    <span className={s.couleur}>{t(`statuts.${s.cle}`)}</span>
                    {d.copie?.statut === "CORRIGEE" && d.copie.note != null && d.copie.noteMax && <span className="text-sm font-bold text-ink-primary">{fmt(d.copie.note)} / {fmt(d.copie.noteMax)}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {/* Les documents interactifs ne sont plus au menu : ceux déjà donnés restent ouverts d'ici. */}
      {anciens.length > 0 && (
        <Link href="/eleve/fiches" className="link-muted text-sm">{t("anciensDocuments", { n: anciens.length })}</Link>
      )}
    </div>
  );
}
