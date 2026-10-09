import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { listesDeLaMatiere } from "@/lib/tableau-de-bord";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { Tirage } from "@/components/outils/tirage";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";

/** Tirage au sort et groupes pour les classes d'une matière de l'enseignant. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function TiragePage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("tirage"), getLocale()]);
  const listes = await listesDeLaMatiere(etablissementDe(acces), acces.id, matiereId);
  if (!listes) notFound();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={adresseMatiere(listes.matiere.id)} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {nomLocalise(langue, listes.matiere)}
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-secondary">{t("intro")}</p>
      </div>
      {/* Seuls l'identifiant et le nom affiché de chaque élève partent vers le navigateur. */}
      <Tirage classes={listes.classes.map((c) => ({ id: c.id, nom: c.nom, eleves: c.eleves.map((e) => ({ id: e.id, nom: nomCompletLocalise(langue, e) })) }))} />
    </div>
  );
}
