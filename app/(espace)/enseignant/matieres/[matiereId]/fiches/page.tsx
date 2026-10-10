import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { fichesDeLEnseignant } from "@/lib/fiches-interactives";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { NouvelleFiche } from "@/components/fiches/nouvelle-fiche";
import { publierFicheAction } from "../../../fiches-actions";

/** Documents interactifs d'une matière de l'enseignant. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function FichesMatierePage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("fiches"), getLocale()]);
  const donnees = await fichesDeLEnseignant(etablissementDe(acces), acces.id, matiereId);
  if (!donnees) notFound();
  const { matiere, classes, fiches } = donnees;
  const nomClasse = new Map(classes.map((c) => [c.id, c.nom]));
  const base = `${adresseMatiere(matiere.id)}/fiches`;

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
        {fiches.length === 0 && <p className="card p-5 text-sm text-ink-secondary">{t("vide")}</p>}
        {fiches.map((f) => (
          <section key={f.id} className="card animate-fade-in-up flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
              <h2 className="section-title min-w-0 flex-1 basis-48" dir="auto">
                <Link href={`${base}/${f.id}`} className="hover:underline">{f.titre}</Link>
              </h2>
              <span className={f.publie ? "badge-succes" : "badge-neutre"}>{t(f.publie ? "fiche.publieeBadge" : "fiche.brouillon")}</span>
            </div>
            <p className="text-xs text-ink-muted">
              {t("fiche.pour", { classes: f.classeIds.map((id) => isoler(nomClasse.get(id) ?? "")).join(" · ") })} · {t("fiche.compte", { zones: f.zones, rendus: f.rendus, commences: f.commences })}
            </p>
            {!f.pret && <p className="text-sm text-attention-texte">{t("fiche.sansContenu")}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`${base}/${f.id}`} className="btn-primary">{t("fiche.ouvrir")}</Link>
              <Link href={`${base}/${f.id}/rendus`} className="btn-secondary">{t("fiche.rendus")}</Link>
              <FormulaireAction action={publierFicheAction}>
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="publie" value={f.publie ? "non" : "oui"} />
                <button type="submit" disabled={!f.publie && !f.pret} className="btn-secondary">{t(f.publie ? "fiche.depublier" : "fiche.publier")}</button>
              </FormulaireAction>
            </div>
          </section>
        ))}

        <section className="card animate-fade-in-up p-5">
          <h2 className="section-title mb-1">{t("nouvelle.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("nouvelle.intro")}</p>
          {acces.isDemo ? <p className="text-sm text-ink-secondary">{t("nouvelle.demo")}</p> : <NouvelleFiche matiereId={matiere.id} classes={classes} adresseDesFiches={base} />}
        </section>
      </fieldset>
    </div>
  );
}
