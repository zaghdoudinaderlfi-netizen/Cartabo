import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { fichePourLEleve } from "@/lib/fiches-interactives";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { CalculatriceDeLaMatiere } from "@/components/espace/calculatrice-de-la-matiere";
import { RemplirFiche } from "@/components/fiches/remplir-fiche";

/** Un document interactif à remplir, ou le compte rendu déjà remis. Un brouillon, ou le document d'une autre classe : introuvable. */
export default async function FicheDeLElevePage({ params, searchParams }: { params: Promise<{ ficheId: string }>; searchParams: Promise<{ direct?: string }> }) {
  const acces = await exigerRole("ELEVE");
  const [{ ficheId }, { direct }, t, langue] = await Promise.all([params, searchParams, getTranslations("fiches.eleve"), getLocale()]);
  const fiche = await fichePourLEleve(etablissementDe(acces), acces.id, ficheId);
  if (!fiche) notFound();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/eleve/fiches" className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retour")}
        </Link>
        <p className="eyebrow mt-3">{nomLocalise(langue, fiche.matiere)}</p>
        <CalculatriceDeLaMatiere etablissementId={etablissementDe(acces)} matiereId={fiche.matiere.id} />
        <h1 className="page-title mt-1" dir="auto">{fiche.titre}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("par", { nom: nomCompletLocalise(langue, fiche.enseignant) })}</p>
        {fiche.consigne && <p className="mt-3 whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{fiche.consigne}</p>}
      </div>

      {fiche.rendueLe && (
        <section className="card animate-fade-in-up flex flex-col gap-2 p-5" role="status">
          <p className="font-bold text-ink-primary">{t("renduLe", { date: formaterDate(langue, fiche.rendueLe) })}</p>
          {fiche.correction && fiche.correction.total > 0 && <p className="text-sm text-ink-secondary">{t("score", { justes: fiche.correction.justes, total: fiche.correction.total })}</p>}
          {fiche.commentaire && (
            <div className="rounded-lg bg-sauge p-3">
              <p className="eyebrow mb-1">{t("motDuProf")}</p>
              <p className="whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{fiche.commentaire}</p>
            </div>
          )}
        </section>
      )}

      <RemplirFiche ficheId={fiche.id} source={fiche.source} html={fiche.html} pages={fiche.pages} zones={fiche.zones} valeursInitiales={fiche.valeurs} lecture={!!fiche.rendueLe} correction={fiche.correction?.parZone} demo={acces.isDemo} coursDirect={typeof direct === "string" && direct ? direct : null} />
    </div>
  );
}
