import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { nomLocalise } from "@/i18n/config";
import { FICHIERS_MAX, LONGUEUR_MAX_CONTENU, LONGUEUR_MAX_TITRE } from "@/lib/cours-regles";
import { LONGUEUR_MAX_LIEN } from "@/lib/tableau-de-bord-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { EnvoiFichier } from "@/components/cours/envoi-fichier";
import { ListeFichiers, type FichierDeLecon } from "@/components/cours/liste-fichiers";
import { enregistrerLeconAction, supprimerFichierAction } from "@/app/(espace)/enseignant/cours-actions";

type Matiere = { id: string; nom: string; nomAr: string | null };

/** Écriture d'une leçon par son enseignant : nouvelle (dans un chapitre) ou existante. La page appelle sa garde de rôle AVANT de rendre ce composant. */
export async function FormulaireLecon({
  chapitre,
  lecon,
  gele,
}: {
  chapitre: { id: string; titre: string; matiere: Matiere };
  lecon?: { id: string; titre: string; contenu: string; lien: string | null; lienIntegre: boolean; video: string | null; publiee: boolean; fichiers: FichierDeLecon[] };
  gele: boolean;
}) {
  const [t, langue] = await Promise.all([getTranslations("cours"), getLocale()]);
  const retour = `${adresseMatiere(chapitre.matiere.id)}/cours`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={retour} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {t("lecon.retour", { matiere: nomLocalise(langue, chapitre.matiere) })}
        </Link>
        <h1 className="page-title mt-1" dir="auto">{lecon ? lecon.titre : t("lecon.nouvelle")}</h1>
        <p className="mt-1 text-sm text-ink-secondary" dir="auto">{t("lecon.dans", { titre: chapitre.titre })}</p>
      </div>

      <fieldset disabled={gele} className="contents">
        <section className="card animate-fade-in-up p-5">
          <FormulaireAction action={enregistrerLeconAction} className="flex flex-col gap-4">
            <input type="hidden" name="chapitreId" value={chapitre.id} />
            <input type="hidden" name="matiereId" value={chapitre.matiere.id} />
            {lecon && <input type="hidden" name="id" value={lecon.id} />}
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("lecon.champTitre")}</span>
              <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} defaultValue={lecon?.titre ?? ""} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("lecon.champContenu")}</span>
              <textarea name="contenu" rows={14} maxLength={LONGUEUR_MAX_CONTENU} defaultValue={lecon?.contenu ?? ""} className="input leading-relaxed" dir="auto" />
              <span className="text-xs text-ink-muted">{t("lecon.contenuAide")}</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("lecon.champVideo")}</span>
              <input name="video" type="url" inputMode="url" maxLength={LONGUEUR_MAX_LIEN} defaultValue={lecon?.video ?? ""} placeholder="https://" className="input" dir="ltr" />
              <span className="text-xs text-ink-muted">{t("lecon.videoAide")}</span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("lecon.champLien")}</span>
              <input name="lien" type="url" inputMode="url" maxLength={LONGUEUR_MAX_LIEN} defaultValue={lecon?.lien ?? ""} placeholder="https://" className="input" dir="ltr" />
            </label>
            <label className="flex min-h-11 items-start gap-2 text-sm text-ink-primary">
              <input type="checkbox" name="lienIntegre" defaultChecked={lecon?.lienIntegre ?? false} className="mt-1" />
              <span>
                {t("lecon.lienIntegre")}
                <span className="block text-xs text-ink-muted">{t("lecon.lienIntegreAide")}</span>
              </span>
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-bold text-ink-primary">
              <input type="checkbox" name="publiee" defaultChecked={lecon?.publiee ?? false} />
              {t("lecon.publiee")}
            </label>
            <div><button type="submit" className="btn-primary">{t("lecon.enregistrer")}</button></div>
          </FormulaireAction>
        </section>

        <section className="card animate-fade-in-up flex flex-col gap-3 p-5">
          <h2 className="section-title">{t("fichiers.titre")}</h2>
          {!lecon ? (
            <p className="text-sm text-ink-secondary">{t("fichiers.apresEnregistrement")}</p>
          ) : (
            <>
              {lecon.fichiers.length === 0 && <p className="text-sm text-ink-secondary">{t("fichiers.aucun")}</p>}
              <ListeFichiers
                fichiers={lecon.fichiers}
                action={(f) => (
                  <FormulaireAction action={supprimerFichierAction} confirmation={t("fichiers.supprimerConfirmer", { nom: f.nom })}>
                    <input type="hidden" name="id" value={f.id} />
                    <button type="submit" className="btn-danger">{t("fichiers.supprimer")}</button>
                  </FormulaireAction>
                )}
              />
              {gele ? null : lecon.fichiers.length >= FICHIERS_MAX ? (
                <p className="text-xs text-ink-muted">{t("fichiers.plein", { n: FICHIERS_MAX })}</p>
              ) : (
                <EnvoiFichier leconId={lecon.id} />
              )}
            </>
          )}
        </section>
      </fieldset>
    </div>
  );
}
