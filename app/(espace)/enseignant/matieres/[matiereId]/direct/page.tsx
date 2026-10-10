import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { coursDeLaMatiere, suiviDuCours } from "@/lib/direct";
import { DUREE_MAX_COURS_MS } from "@/lib/direct-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { SuiviDirect } from "@/components/direct/suivi-direct";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { demarrerCoursAction } from "@/app/(espace)/enseignant/direct-actions";

const HEURE = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" });

/** Cours en direct des classes d'une matière de l'enseignant : démarrer, suivre, terminer. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function DirectPage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("direct"), getLocale()]);
  const matiere = await coursDeLaMatiere(etablissementId, acces.id, matiereId);
  if (!matiere) notFound();
  const cours = await Promise.all(matiere.cours.map(async (c) => ({ ...c, suivi: c.coursId ? await suiviDuCours(etablissementId, acces.id, c.coursId) : null })));

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href={adresseMatiere(matiere.matiere.id)} className="link-muted text-sm">
          <span aria-hidden className="rtl:hidden">← </span>
          <span aria-hidden className="hidden rtl:inline">→ </span>
          {nomLocalise(langue, matiere.matiere)}
        </Link>
        <h1 className="page-title mt-1">{t("titre")}</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      {cours.map((c) => (
        <section key={c.enseignementId} className="card animate-fade-in-up flex flex-col gap-4 p-5">
          <h2 className="section-title">{isoler(c.classe.nom)}</h2>
          {c.suivi?.etat.enCours ? (
            // Seuls l'identifiant et le nom affiché de chaque élève partent vers le navigateur.
            <SuiviDirect
              key={c.suivi.id}
              coursId={c.suivi.id}
              eleves={c.suivi.eleves.map((e) => ({ id: e.id, nom: nomCompletLocalise(langue, e) }))}
              initial={c.suivi.etat}
              lienVisio={c.lienVisio}
              depuis={HEURE.format(c.suivi.ouvertLe)}
            />
          ) : c.lienVisio ? (
            <FormulaireAction action={demarrerCoursAction}>
              <input type="hidden" name="enseignementId" value={c.enseignementId} />
              <button type="submit" className="btn-primary" disabled={acces.isDemo}>{t("demarrer")}</button>
            </FormulaireAction>
          ) : (
            <p className="text-sm text-ink-secondary">
              {t("sansSalle")}{" "}
              <Link href={`${adresseMatiere(matiere.matiere.id)}#visio`} className="font-bold text-ink-primary underline">{t("reglerSalle")}</Link>
            </p>
          )}
        </section>
      ))}
      <p className="text-xs text-ink-muted">{t("duree", { heures: DUREE_MAX_COURS_MS / 3_600_000 })}</p>
    </div>
  );
}
