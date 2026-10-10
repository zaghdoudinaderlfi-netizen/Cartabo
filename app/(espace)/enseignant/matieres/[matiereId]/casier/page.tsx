import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { casiersDeLEnseignant } from "@/lib/casier";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { ChampsCasier } from "@/components/casier-champs";
import { enregistrerCasierAction, ouvrirCasierAction } from "../../../../casier-actions";

/** Casiers d'une matière de l'enseignant. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function CasiersMatierePage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("casier"), getLocale()]);
  const donnees = await casiersDeLEnseignant(etablissementDe(acces), acces.id, matiereId);
  if (!donnees) notFound();
  const { matiere, classes, casiers } = donnees;
  const nomClasse = new Map(classes.map((c) => [c.id, c.nom]));
  const base = `${adresseMatiere(matiere.id)}/casier`;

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
        {casiers.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>}
        {casiers.map((c) => (
          <section key={c.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <h2 className="section-title min-w-0 flex-1 basis-48" dir="auto">
                <Link href={`${base}/${c.id}`} className="hover:underline">{c.titre}</Link>
              </h2>
              <span className={c.ouvert ? "badge-succes" : "badge-neutre"}>{t(c.ouvert ? "casier.ouvertBadge" : "casier.fermeBadge")}</span>
            </div>
            <p className="text-xs text-ink-muted">
              {t("casier.pour", { classes: c.classeIds.map((id) => isoler(nomClasse.get(id) ?? "")).join(" · ") })}
              {c.pourLe && <> · {t("casier.pourLe", { date: formaterDate(langue, c.pourLe) })}</>} · {t("casier.compte", { n: c.depots })}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`${base}/${c.id}`} className="btn-primary">{t("casier.voir")}</Link>
              <FormulaireAction action={ouvrirCasierAction}>
                <input type="hidden" name="id" value={c.id} />
                <input type="hidden" name="ouvert" value={c.ouvert ? "non" : "oui"} />
                <button type="submit" className="btn-secondary">{t(c.ouvert ? "casier.fermer" : "casier.rouvrir")}</button>
              </FormulaireAction>
            </div>
          </section>
        ))}

        <section className="card animate-fade-in-up p-5">
          <h2 className="section-title mb-4">{t("casier.ajouter")}</h2>
          <FormulaireAction action={enregistrerCasierAction} className="flex flex-col gap-3">
            <ChampsCasier matiereId={matiere.id} classes={classes} />
            <div><button type="submit" className="btn-primary">{t("casier.ajouter")}</button></div>
          </FormulaireAction>
        </section>
      </fieldset>
    </div>
  );
}
