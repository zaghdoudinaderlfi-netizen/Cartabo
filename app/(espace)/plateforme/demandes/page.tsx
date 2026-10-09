import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole } from "@/lib/acces";
import { formaterDate } from "@/i18n/config";
import { STATUTS_DEMANDE, estStatutDemande } from "@/lib/demandes-regles";
import { compterDemandes, listerDemandes } from "@/lib/plateforme";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { creerDepuisDemandeAction, mettreAJourDemandeAction } from "../actions";

export default async function DemandesPage({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  const acces = await exigerRole("SUPER_ADMIN");
  const { statut: brut } = await searchParams;
  const statut = estStatutDemande(brut) ? brut : undefined;

  const [t, tt, langue, demandes, decomptes] = await Promise.all([
    getTranslations("plateforme.demandes"),
    getTranslations("types"),
    getLocale(),
    listerDemandes(acces.id, statut),
    compterDemandes(acces.id),
  ]);
  const nombre = new Map(decomptes.map((d) => [d.statut, d._count]));
  const total = decomptes.reduce((n, d) => n + d._count, 0);
  const onglet = (actif: boolean) => (actif ? "btn-primary" : "btn-secondary");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <nav className="flex flex-wrap gap-2">
        <Link href="/plateforme/demandes" className={onglet(!statut)}>{t("toutes", { n: total })}</Link>
        {STATUTS_DEMANDE.map((s) => (
          <Link key={s} href={`/plateforme/demandes?statut=${s}`} className={onglet(statut === s)}>
            {t(`statuts.${s}`)} · {nombre.get(s) ?? 0}
          </Link>
        ))}
      </nav>

      {demandes.length === 0 && <p className="card p-6 text-sm text-ink-muted">{t("aucune")}</p>}

      {demandes.map((d) => (
        <section key={d.id} className="card animate-fade-in-up flex flex-col gap-3 p-6">
          <div>
            <h2 className="section-title" dir="auto">{d.nomEtablissement}</h2>
            <p className="text-sm text-ink-secondary">
              {tt(d.type)} · <span dir="auto">{d.ville}</span>
              {d.nbEleves ? ` · ${t("nbEleves", { n: d.nbEleves })}` : ""} · {formaterDate(langue, d.createdAt)}
            </p>
          </div>
          <p className="text-sm text-ink-primary">
            <span dir="auto">{d.contactNom}</span>
            {d.contactFonction && <span className="text-ink-secondary" dir="auto"> ({d.contactFonction})</span>}
            {" · "}
            <a href={`tel:${d.telephone}`} dir="ltr" className="hover:text-neon-cyan">{d.telephone}</a>
            {" · "}
            <a href={`mailto:${d.email}`} dir="ltr" className="hover:text-neon-cyan">{d.email}</a>
          </p>
          {d.message && <p className="whitespace-pre-wrap rounded-lg bg-space-surface2 p-3 text-sm text-ink-secondary" dir="auto">{d.message}</p>}
          {!d.emailEnvoye && <p className="text-xs text-amber-600 dark:text-amber-300">{t("emailNonEnvoye")}</p>}

          <FormulaireAction action={mettreAJourDemandeAction} className="grid gap-3 sm:grid-cols-[12rem_1fr]">
            <input type="hidden" name="id" value={d.id} />
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("statut")}</span>
              <select name="statut" defaultValue={d.statut} className="input">
                {STATUTS_DEMANDE.map((s) => (
                  <option key={s} value={s}>{t(`statuts.${s}`)}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("notes")}</span>
              <textarea name="notes" rows={2} maxLength={2000} defaultValue={d.notes ?? ""} className="input" dir="auto" />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="btn-secondary">{t("enregistrer")}</button>
            </div>
          </FormulaireAction>
          <form action={creerDepuisDemandeAction}>
            <input type="hidden" name="id" value={d.id} />
            <button type="submit" className="btn-primary">{t("creerEtablissement")}</button>
          </form>
        </section>
      ))}
    </div>
  );
}
