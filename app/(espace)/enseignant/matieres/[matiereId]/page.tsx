import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { EspaceMatiere } from "@/components/tableau/tableau-enseignant";

/** L'espace d'une matière de l'enseignant. Une matière qu'il n'enseigne pas répond « introuvable ». */
export default async function MatierePage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t] = await Promise.all([params, getTranslations("tableau.matieres")]);
  const espace = await EspaceMatiere({ acces, matiereId });
  if (!espace) notFound();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/enseignant/matieres" className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retour")}
        </Link>
        <h1 className="page-title mt-1">{espace.titre}</h1>
      </div>
      {espace.contenu}
    </div>
  );
}
