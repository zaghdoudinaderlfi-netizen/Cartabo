import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDateHeure, isoler } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { copiePourCorrection } from "@/lib/studio/devoirs";
import { CorrectionCopie } from "@/components/studio/correction-copie";

/** Une copie : le cours avec les réponses de l'élève et la correction, puis note, commentaire, « Rendre à l'élève ». */
export default async function CopiePage({ params }: { params: Promise<{ devoir: string; eleve: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ devoir: devoirId, eleve: eleveId }, t, langue] = await Promise.all([params, getTranslations("studio.devoirs"), getLocale()]);
  const donnees = await copiePourCorrection(etablissementDe(acces), acces.id, devoirId, eleveId);
  if (!donnees?.copie) notFound();
  const { devoir, eleve, contenu, copie, fichiers, auto, medias } = donnees;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={`/enseignant/studio/devoirs/${devoir.id}`} className="link-muted text-sm">{t("retourRendus")}</Link>
        <h1 className="page-title mt-1">{nomCompletLocalise(langue, eleve)}</h1>
        <p className="mt-1 text-sm text-ink-secondary" dir="auto">
          {devoir.version.titre} · {isoler(devoir.classe.nom)}
          {copie.renduLe ? ` · ${t("renduLe", { date: formaterDateHeure(langue, copie.renduLe) })}` : ` · ${t("statuts.enCours")}`}
        </p>
      </div>
      <CorrectionCopie
        devoirId={devoir.id}
        copieId={copie.id}
        langue={devoir.cours.langue === "AR" ? "ar" : "fr"}
        contenu={contenu}
        reponses={copie.reponses}
        medias={medias}
        fichiers={Object.fromEntries(fichiers.flatMap((f) => (f.adresse ? [[f.id, f.adresse]] : [])))}
        auto={auto}
        statut={copie.statut}
        note={copie.note}
        noteMax={copie.noteMax}
        commentaire={copie.commentaire}
        corrigeable={copie.statut !== "EN_COURS" || devoir.etat === "ferme"}
      />
    </div>
  );
}
