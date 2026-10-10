import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { grillesDeLEnseignant } from "@/lib/oral";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { ChampsGrille } from "@/components/oral/champs-grille";
import { enregistrerGrilleAction } from "../../../oral-actions";

/** Grilles d'oral d'une matière de l'enseignant. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function GrillesOralPage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("oral"), getLocale()]);
  const donnees = await grillesDeLEnseignant(etablissementDe(acces), acces.id, matiereId);
  if (!donnees) notFound();
  const { matiere, classes, grilles } = donnees;
  const nomClasse = new Map(classes.map((c) => [c.id, c.nom]));
  const base = `${adresseMatiere(matiere.id)}/oral`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={adresseMatiere(matiere.id)} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {nomLocalise(langue, matiere)}
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        {grilles.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>}
        {grilles.map((g) => (
          <section key={g.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
            <h2 className="section-title" dir="auto">
              <Link href={`${base}/${g.id}`} className="hover:underline">{g.titre}</Link>
            </h2>
            <p className="text-xs text-ink-muted">
              {t("grille.pour", { classes: g.classeIds.map((id) => isoler(nomClasse.get(id) ?? "")).join(" · ") })} · {t("grille.nbCriteres", { n: g.criteres })} · {t("grille.compte", { n: g.publiees })}
              {g.brouillons > 0 && <> · {t("grille.compteBrouillons", { n: g.brouillons })}</>}
            </p>
            <div><Link href={`${base}/${g.id}`} className="btn-primary">{t("grille.voir")}</Link></div>
          </section>
        ))}

        <section className="card animate-fade-in-up p-5">
          <h2 className="section-title mb-4">{t("grille.ajouter")}</h2>
          <FormulaireAction action={enregistrerGrilleAction} className="flex flex-col gap-3">
            <ChampsGrille matiereId={matiere.id} classes={classes} />
            <div><button type="submit" className="btn-primary">{t("grille.ajouter")}</button></div>
          </FormulaireAction>
        </section>
      </fieldset>
    </div>
  );
}
