import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler } from "@/i18n/config";
import { tableauDeLEnseignant } from "@/lib/direct-tableau";
import { ficheAModifier } from "@/lib/fiches-interactives";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { TableauDirect } from "@/components/direct/tableau-direct";

/** Tableau d'un cours en direct de l'enseignant : le document montré à la classe, sur lequel il trace. Un cours qui n'est pas le sien, terminé, ou sans document : introuvable. */
export default async function TableauDuCoursPage({ params }: { params: Promise<{ matiereId: string; coursId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const [{ matiereId, coursId }, t] = await Promise.all([params, getTranslations("direct.tableau")]);
  const tableau = await tableauDeLEnseignant(etablissementId, acces.id, coursId);
  if (!tableau || tableau.matiereId !== matiereId || !tableau.enCours || !tableau.ficheId) notFound();
  const fiche = await ficheAModifier(etablissementId, acces.id, tableau.ficheId);
  if (!fiche) notFound();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`${adresseMatiere(matiereId)}/direct`} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retour")}
        </Link>
        <p className="eyebrow mt-3">{t("classe", { nom: isoler(tableau.classe) })}</p>
        <h1 className="page-title mt-1" dir="auto">{fiche.titre}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      <TableauDirect coursId={tableau.coursId} source={fiche.source} html={fiche.html} pages={fiche.pages} zones={fiche.zones} traitsInitiaux={tableau.traits} gele={acces.isDemo} />
    </div>
  );
}
