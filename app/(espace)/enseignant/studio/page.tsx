import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { bibliotheque, matieresEtNiveaux } from "@/lib/studio/cours";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { archiverCoursAction, dupliquerCoursAction } from "./actions";

type Recherche = { q?: string; matiere?: string; niveau?: string; archives?: string; vue?: string };

/** Bibliothèque des cours du studio de l'enseignant : recherche, filtres, dupliquer, archiver. Hors formule : introuvable. */
export default async function BibliothequeStudioPage({ searchParams }: { searchParams: Promise<Recherche> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const [t, langue, recherche, { matieres, niveaux }] = await Promise.all([getTranslations("studio"), getLocale(), searchParams, matieresEtNiveaux(etablissementId, acces.id)]);
  const vue = recherche.vue === "partages" || recherche.vue === "collegues" ? recherche.vue : "miens";
  const archives = vue === "miens" && recherche.archives === "1";
  const cours = await bibliotheque(etablissementId, acces.id, {
    recherche: recherche.q?.trim().slice(0, 80) || undefined,
    matiereId: matieres.find((m) => m.id === recherche.matiere)?.id,
    niveauId: niveaux.find((n) => n.id === recherche.niveau)?.id,
    archives,
    vue,
  });
  const lien = (v: string, a = false) => `/enseignant/studio?${new URLSearchParams({ ...(v !== "miens" ? { vue: v } : {}), ...(a ? { archives: "1" } : {}) })}`;
  if (!cours) notFound();

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3 animate-fade-in-up">
        <div>
          <h1 className="page-title">{t("bibliotheque.titre")}</h1>
          <p className="mt-1 text-sm text-ink-secondary">{t("bibliotheque.intro")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/enseignant/studio/devoirs" className="btn-secondary min-h-11">{t("devoirs.titre")}</Link>
          <Link href="/enseignant/studio/nouveau" className="btn-primary min-h-11">{t("bibliotheque.nouveau")}</Link>
        </div>
      </div>

      <form method="get" className="card grid gap-3 p-4 animate-fade-in-up sm:grid-cols-5" aria-label={t("bibliotheque.filtres")}>
        <input type="search" name="q" defaultValue={recherche.q ?? ""} placeholder={t("bibliotheque.rechercher")} aria-label={t("bibliotheque.rechercher")} className="input min-h-11 sm:col-span-2" />
        <select name="matiere" defaultValue={recherche.matiere ?? ""} aria-label={t("bibliotheque.toutesMatieres")} className="input min-h-11">
          <option value="">{t("bibliotheque.toutesMatieres")}</option>
          {matieres.map((m) => <option key={m.id} value={m.id}>{nomLocalise(langue, m)}</option>)}
        </select>
        <select name="niveau" defaultValue={recherche.niveau ?? ""} aria-label={t("bibliotheque.tousNiveaux")} className="input min-h-11">
          <option value="">{t("bibliotheque.tousNiveaux")}</option>
          {niveaux.map((n) => <option key={n.id} value={n.id}>{nomLocalise(langue, n)}</option>)}
        </select>
        {archives && <input type="hidden" name="archives" value="1" />}
        {vue !== "miens" && <input type="hidden" name="vue" value={vue} />}
        <button type="submit" className="btn-secondary min-h-11">{t("bibliotheque.filtrer")}</button>
      </form>

      <nav className="flex flex-wrap gap-2 text-sm" aria-label={t("bibliotheque.vues")}>
        {([["miens", false, "enCours"], ["miens", true, "archives"], ["partages", false, "partagesAvecMoi"], ["collegues", false, "collegues"]] as const).map(([v, a, cle]) => {
          const actif = vue === v && archives === a;
          return <Link key={cle} href={lien(v, a)} aria-current={actif ? "page" : undefined} className={actif ? "btn-primary min-h-11" : "btn-secondary min-h-11"}>{t(`bibliotheque.${cle}`)}</Link>;
        })}
      </nav>

      {cours.length === 0 ? (
        <p className="card p-6 text-sm text-ink-secondary">{t(vue === "partages" ? "bibliotheque.aucunPartage" : vue === "collegues" ? "bibliotheque.aucunCollegue" : archives ? "bibliotheque.aucuneArchive" : "bibliotheque.vide")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {cours.map((c) => (
            <li key={c.id} className="card flex flex-col gap-3 p-5 animate-fade-in-up">
              <div className="flex flex-wrap items-start gap-2">
                <Link href={`/enseignant/studio/${c.id}`} target="_blank" rel="opener" className="min-w-0 flex-1 font-heading text-lg font-extrabold leading-tight text-ink-primary hover:underline" dir="auto">
                  {langue === "ar" && c.titreAr ? c.titreAr : c.titre}
                </Link>
                <span className={c.statut === "PUBLIE" ? "badge-succes" : "badge-neutre"}>{t(`statuts.${c.statut}`)}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {c.estModele && <span className="badge-info">{t("bibliotheque.modele")}</span>}
                {c.partage === "ETABLISSEMENT" && <span className="badge-info">{t("bibliotheque.partage")}</span>}
                {vue === "miens" && c._count.coEditeurs > 0 && <span className="badge-neutre">{t("bibliotheque.coEditeurs", { n: c._count.coEditeurs })}</span>}
              </div>
              <p className="text-xs text-ink-muted">
                {[vue !== "miens" && nomCompletLocalise(langue, c.enseignant), nomLocalise(langue, c.matiere), c.niveau && nomLocalise(langue, c.niveau), t("bibliotheque.modifieLe", { date: formaterDate(langue, c.updatedAt) })].filter(Boolean).join(" · ")}
              </p>
              <fieldset disabled={acces.isDemo} className="flex flex-wrap items-center gap-2">
                {vue === "collegues" ? (
                  <Link href={`/enseignant/studio/voir/${c.id}`} className="btn-primary min-h-11">{t("bibliotheque.voir")}</Link>
                ) : (
                  <Link href={`/enseignant/studio/${c.id}`} target="_blank" rel="opener" className="btn-primary min-h-11">{t("bibliotheque.ouvrir")}</Link>
                )}
                <FormulaireAction action={dupliquerCoursAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <button type="submit" className="btn-secondary min-h-11">{t("bibliotheque.dupliquer")}</button>
                </FormulaireAction>
                {vue === "miens" && (
                  <FormulaireAction action={archiverCoursAction}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="archive" value={archives ? "0" : "1"} />
                    <button type="submit" className="btn-ghost min-h-11">{t(archives ? "bibliotheque.desarchiver" : "bibliotheque.archiver")}</button>
                  </FormulaireAction>
                )}
              </fieldset>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
