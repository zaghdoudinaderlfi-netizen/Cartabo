import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler } from "@/i18n/config";
import { rendusDeLaFiche } from "@/lib/fiches-interactives";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";

const BADGES = { rendu: "badge-succes", enCours: "badge-attention", absent: "badge-neutre" } as const;

/** Comptes rendus d'un document de l'enseignant, classe par classe. Un document qui n'est pas le sien : introuvable. */
export default async function RendusFichePage({ params }: { params: Promise<{ matiereId: string; ficheId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId, ficheId }, t, langue] = await Promise.all([params, getTranslations("fiches.rendus"), getLocale()]);
  const donnees = await rendusDeLaFiche(etablissementDe(acces), acces.id, ficheId);
  if (!donnees || donnees.fiche.matiere.id !== matiereId) notFound();
  const { fiche, classes } = donnees;
  const base = `${adresseMatiere(fiche.matiere.id)}/fiches/${fiche.id}`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={base} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          <span dir="auto">{fiche.titre}</span>
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t(fiche.corrigees > 0 ? "introCorrige" : "intro", { n: fiche.corrigees })}</p>
      </div>

      {classes.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("aucuneClasse")}</p>}
      {classes.map((classe) => (
        <section key={classe.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="section-title">{isoler(classe.nom)}</h2>
            <p className="text-sm text-ink-secondary">{t("participation", { n: classe.eleves.filter((e) => e.etat === "rendu").length, total: classe.eleves.length })}</p>
          </div>
          {classe.eleves.length === 0 ? (
            <p className="text-sm text-ink-secondary">{t("aucunEleve")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-space-border">
              {classe.eleves.map(({ eleve, etat, justes, total, rendueLe, commente }) => (
                <li key={eleve.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                  <span className="min-w-0 flex-1 basis-40 font-bold text-ink-primary">{nomCompletLocalise(langue, eleve)}</span>
                  <span className={BADGES[etat]}>{t(`etat.${etat}`)}</span>
                  {etat !== "absent" && total > 0 && <span className="text-sm text-ink-secondary" dir="ltr">{justes} / {total}</span>}
                  {rendueLe && <span className="text-xs text-ink-muted">{formaterDate(langue, rendueLe)}</span>}
                  {commente && <span className="badge-info">{t("commente")}</span>}
                  {etat !== "absent" && <Link href={`${base}/rendus/${eleve.id}`} className="btn-secondary">{t("voir")}</Link>}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
