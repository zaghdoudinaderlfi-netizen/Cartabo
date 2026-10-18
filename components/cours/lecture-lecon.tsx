import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ExternalLink, PlayCircle } from "lucide-react";
import { formaterDate, nomLocalise } from "@/i18n/config";
import { lecteurVideo } from "@/lib/cours-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import type { leconPourLEleve } from "@/lib/cours";
import { ListeFichiers } from "@/components/cours/liste-fichiers";
import { CouvertureMatiere } from "@/components/espace/couverture-matiere";

/** Une leçon publiée, telle que l'élève ou le parent la lit. Les données viennent de lib/cours.ts, qui porte les contrôles d'accès. */
export async function LectureLecon({ lecon, base, photo }: { lecon: NonNullable<Awaited<ReturnType<typeof leconPourLEleve>>>; /** /eleve/cours ou /parent/cours. */ base: string; /** Photo de la matière envoyée par l'établissement (couverture). */ photo?: string | null }) {
  const [t, langue] = await Promise.all([getTranslations("cours.eleve"), getLocale()]);
  const lecteur = lecteurVideo(lecon.video);
  const rang = lecon.voisines.findIndex((l) => l.id === lecon.id);
  const precedente = rang > 0 ? lecon.voisines[rang - 1] : null;
  const suivante = rang !== -1 && rang < lecon.voisines.length - 1 ? lecon.voisines[rang + 1] : null;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={base} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("retour")}
        </Link>
      </div>
      {/* Couverture aux couleurs de la matière de la leçon. */}
      <CouvertureMatiere matiere={lecon.chapitre.matiere.code} photo={photo} compacte>
        <p className="text-xs font-bold uppercase tracking-widest text-white/85">
          {nomLocalise(langue, lecon.chapitre.matiere)} · <span dir="auto">{lecon.chapitre.titre}</span>
        </p>
        <h1 className="page-title !text-white" dir="auto">{lecon.titre}</h1>
        <p className="text-sm text-white/90">
          {t("par", { nom: nomCompletLocalise(langue, lecon.chapitre.enseignant) })} · {t("majLe", { date: formaterDate(langue, lecon.updatedAt) })}
        </p>
      </CouvertureMatiere>

      <article className="card animate-fade-in-up flex flex-col gap-5 p-5 sm:p-8">
        {lecteur && (
          <div className="aspect-video w-full overflow-hidden rounded-lg border border-space-border bg-space-deep">
            <iframe
              src={lecteur}
              title={t("video")}
              loading="lazy"
              allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              referrerPolicy="strict-origin-when-cross-origin"
              className="h-full w-full"
            />
          </div>
        )}
        {lecon.contenu && (
          <div className="whitespace-pre-wrap break-words text-base leading-relaxed text-ink-primary" dir="auto">{lecon.contenu}</div>
        )}
        {lecon.lien && lecon.lienIntegre && (
          // Page d'un autre site, affichée dans un cadre isolé : elle ne peut ni lire ni piloter la page de Cartabo.
          <div className="overflow-hidden rounded-lg border border-space-border bg-white">
            <iframe src={lecon.lien} title={t("lienIntegre")} loading="lazy" sandbox="allow-scripts allow-same-origin allow-forms allow-popups" referrerPolicy="no-referrer" className="h-[70vh] min-h-96 w-full" />
            <p className="border-t border-space-border px-3 py-2 text-xs text-ink-muted">{t("lienIntegreAide")}</p>
          </div>
        )}
        {(lecon.lien || (lecon.video && !lecteur)) && (
          <div className="flex flex-wrap gap-2">
            {lecon.video && !lecteur && (
              <a href={lecon.video} target="_blank" rel="noopener noreferrer" className="btn-primary">
                <PlayCircle className="h-4 w-4" aria-hidden />
                {t("ouvrirVideo")}
              </a>
            )}
            {lecon.lien && (
              <a href={lecon.lien} target="_blank" rel="noopener noreferrer" className="btn-secondary">
                <ExternalLink className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                {t("ouvrirLien")}
              </a>
            )}
          </div>
        )}
        {lecon.fichiers.length > 0 && (
          <section aria-labelledby="fichiers-de-la-lecon" className="border-t border-space-border pt-4">
            <h2 id="fichiers-de-la-lecon" className="eyebrow mb-1">{t("fichiers")}</h2>
            <ListeFichiers fichiers={lecon.fichiers} />
          </section>
        )}
      </article>

      {(precedente || suivante) && (
        <nav className="flex flex-wrap justify-between gap-3" aria-label={t("autres")}>
          {precedente ? (
            <Link href={`${base}/${precedente.id}`} className="btn-secondary max-w-full">
              <span className="text-xs text-ink-secondary">{t("precedente")}</span>
              <span className="truncate" dir="auto">{precedente.titre}</span>
            </Link>
          ) : <span />}
          {suivante && (
            <Link href={`${base}/${suivante.id}`} className="btn-secondary max-w-full">
              <span className="text-xs text-ink-secondary">{t("suivante")}</span>
              <span className="truncate" dir="auto">{suivante.titre}</span>
            </Link>
          )}
        </nav>
      )}
      {(lecteur || lecon.lien || lecon.video) && <p className="text-xs text-ink-muted">{t("externe")}</p>}
    </div>
  );
}
