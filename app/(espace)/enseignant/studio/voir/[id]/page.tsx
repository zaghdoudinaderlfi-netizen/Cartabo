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
import { Copy } from "lucide-react";
import { ContenuLecture } from "@/components/studio/lecture/contenu";
import { PageCours } from "@/components/studio/lecture/page-cours";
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

  const titre = langueCours === "ar" && cours.titreAr ? cours.titreAr : cours.titre;

  return (
    <PageCours
      titre={titre}
      sousTitre={[nomCompletLocalise(langue, cours.enseignant), nomLocalise(langue, cours.matiere), cours.niveau && nomLocalise(langue, cours.niveau)].filter(Boolean).join(" · ")}
      retour="/enseignant/studio?vue=collegues"
      libelleRetour={t("pageCours.retourCollegues")}
      langue={langueCours}
      commenceParUnTitre={cours.contenu[0]?.type === "titre"}
      bandeau={<p className="rounded-xl bg-info-fond px-4 py-2 text-sm text-info-texte">{t("lecture.aide")}</p>}
      actions={
        <fieldset disabled={acces.isDemo} className="flex shrink-0 gap-2">
          {cours.modifiable && <Link href={`/enseignant/studio/${cours.id}`} target="_blank" rel="opener" className="btn-secondary hidden min-h-11 sm:inline-flex">{t("bibliotheque.ouvrir")}</Link>}
          <FormulaireAction action={dupliquerCoursAction}>
            <input type="hidden" name="id" value={cours.id} />
            <input type="hidden" name="ouvrir" value="1" />
            <button type="submit" className="btn-primary min-h-11" aria-label={t("lecture.copier")} title={t("lecture.copier")}>
              <Copy className="h-4 w-4" aria-hidden />
              <span className="hidden md:inline">{t("lecture.copier")}</span>
            </button>
          </FormulaireAction>
        </fieldset>
      }
    >
      <ContenuLecture contenu={cours.contenu} langue={langueCours} medias={medias} reponses={{}} corrige contextePage={{ cours: cours.id }} />
    </PageCours>
  );
}
