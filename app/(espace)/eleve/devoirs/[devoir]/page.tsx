import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDateHeure, nomLocalise } from "@/i18n/config";
import { devoirPourEleve } from "@/lib/studio/devoirs";
import { calculatriceDeLaMatiere } from "@/lib/amenagements";
import { schemaPreferencesLecture } from "@/lib/studio/types";
import { CalculatriceDeLaMatiere } from "@/components/espace/calculatrice-de-la-matiere";
import { LecteurDevoir } from "@/components/studio/lecture/lecteur-devoir";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ""));

/**
 * Un devoir du studio pour l'élève. Seulement un devoir de SA classe, déjà
 * ouvert ; avant correction, le contenu arrive sans les bonnes réponses.
 */
export default async function DevoirElevePage({ params }: { params: Promise<{ devoir: string }> }) {
  const acces = await exigerRole("ELEVE");
  const [{ devoir: devoirId }, t, langue] = await Promise.all([params, getTranslations("studio.lecteur"), getLocale()]);
  const etablissementId = etablissementDe(acces);
  const devoir = await devoirPourEleve(etablissementId, acces.id, devoirId, !acces.isDemo);
  if (!devoir) notFound();
  const calculatrice = devoir.amenagements.includes("CALCULATRICE") || (await calculatriceDeLaMatiere(etablissementId, devoir.matiere.id));
  const langueCours = devoir.langue === "AR" ? "ar" : "fr";
  // Profil défini par l'enseignant (aménagements) : appliqué tant que l'élève n'a rien réglé lui-même.
  const preferences = devoir.preferences ?? schemaPreferencesLecture.parse({ taille: devoir.amenagements.includes("SUJET_AGRANDI") ? 2 : 0 });

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <CalculatriceDeLaMatiere etablissementId={etablissementId} matiereId={devoir.matiere.id} />
      <div className="animate-fade-in-up">
        <Link href="/eleve/devoirs" className="link-muted text-sm">{t("retour")}</Link>
        <p className="mt-1 text-sm text-ink-secondary">
          {nomLocalise(langue, devoir.matiere)}
          {devoir.dateLimite && ` · ${t("pourLe", { date: formaterDateHeure(langue, devoir.dateLimite) })}`}
          {devoir.etat === "ferme" && ` · ${t("statuts.ferme")}`}
        </p>
      </div>
      {devoir.copie?.statut === "CORRIGEE" && (
        <section className="card flex flex-col gap-2 border-succes-texte/40 bg-succes-fond p-5" aria-label={t("retourEnseignant")}>
          <p className="font-heading text-lg font-extrabold text-succes-texte">
            {t("retourEnseignant")}
            {devoir.copie.note != null && devoir.copie.noteMax ? ` · ${fmt(devoir.copie.note)} / ${fmt(devoir.copie.noteMax)}` : ""}
          </p>
          {devoir.copie.commentaire && <p className="whitespace-pre-wrap text-sm text-ink-primary" dir="auto">{devoir.copie.commentaire}</p>}
        </section>
      )}
      <LecteurDevoir
        preferences={preferences}
        devoir={{
          id: devoir.id,
          titre: langueCours === "ar" && devoir.titreAr ? devoir.titreAr : devoir.titre,
          langue: langueCours,
          mode: devoir.reglages.mode,
          contenu: devoir.contenu,
          reponses: devoir.copie?.reponses ?? {},
          fichiers: devoir.fichiers,
          medias: devoir.medias,
          statut: devoir.copie?.statut ?? null,
          peutRepondre: devoir.peutRepondre,
          correctionVisible: devoir.correctionVisible,
          finMinutage: devoir.finMinutage?.toISOString() ?? null,
          tiersTemps: devoir.tiersTemps,
          ecriture: !acces.isDemo,
          calculatrice,
          graine: acces.id,
        }}
      />
    </div>
  );
}
