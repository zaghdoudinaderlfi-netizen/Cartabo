import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { coursEnLecture } from "@/lib/studio/cours";
import { mediasDuContenu } from "@/lib/studio/blocs/registre";
import { adressesDesMedias } from "@/lib/studio/medias-serveur";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { ContenuLecture } from "@/components/studio/lecture/contenu";
import { dupliquerCoursAction } from "../../actions";

/**
 * Un cours qu'un collègue partage avec l'établissement, en lecture seule (avec
 * les bonnes réponses) : pour le découvrir, puis le copier à son nom.
 */
export default async function VoirCoursPage({ params }: { params: Promise<{ id: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ id }, t, langue] = await Promise.all([params, getTranslations("studio"), getLocale()]);
  const cours = await coursEnLecture(etablissementDe(acces), acces.id, id);
  if (!cours) notFound();
  const medias = await adressesDesMedias(etablissementDe(acces), mediasDuContenu(cours.contenu));
  const langueCours = cours.langue === "AR" ? "ar" : "fr";

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3 animate-fade-in-up">
        <div>
          <Link href="/enseignant/studio?vue=collegues" className="link-muted text-sm">{t("lecture.retour")}</Link>
          <p className="mt-1 text-sm text-ink-secondary">{[nomCompletLocalise(langue, cours.enseignant), nomLocalise(langue, cours.matiere), cours.niveau && nomLocalise(langue, cours.niveau)].filter(Boolean).join(" · ")}</p>
        </div>
        <fieldset disabled={acces.isDemo} className="flex gap-2">
          {cours.modifiable && <Link href={`/enseignant/studio/${cours.id}`} target="_blank" rel="opener" className="btn-secondary min-h-11">{t("bibliotheque.ouvrir")}</Link>}
          <FormulaireAction action={dupliquerCoursAction}>
            <input type="hidden" name="id" value={cours.id} />
            <input type="hidden" name="ouvrir" value="1" />
            <button type="submit" className="btn-primary min-h-11">{t("lecture.copier")}</button>
          </FormulaireAction>
        </fieldset>
      </div>
      <p className="rounded-xl bg-info-fond px-4 py-2 text-sm text-info-texte">{t("lecture.aide")}</p>
      <article className="card flex flex-col gap-6 p-5 sm:p-8" dir={langueCours === "ar" ? "rtl" : "ltr"} lang={langueCours}>
        <h1 className="font-heading text-3xl font-extrabold text-ink-primary" dir="auto">{langueCours === "ar" && cours.titreAr ? cours.titreAr : cours.titre}</h1>
        <ContenuLecture contenu={cours.contenu} langue={langueCours} medias={medias} reponses={{}} corrige contextePage={{ cours: cours.id }} />
      </article>
    </div>
  );
}
