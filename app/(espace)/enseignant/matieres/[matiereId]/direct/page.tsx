import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { coursDeLaMatiere, suiviDuCours } from "@/lib/direct";
import { DUREE_MAX_COURS_MS } from "@/lib/direct-regles";
import { prisma } from "@/lib/prisma";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { accesALaSalle, visioIntegree as jaasIntegree } from "@/lib/visio";
import { classeVirtuelleOuverte } from "@/lib/livekit";
import { Video } from "lucide-react";
import { SalleVisio } from "@/components/direct/salle-visio";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { SuiviDirect } from "@/components/direct/suivi-direct";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { demarrerCoursAction, montrerFicheAction } from "@/app/(espace)/enseignant/direct-actions";
import { tableauDeLEnseignant } from "@/lib/direct-tableau";

const HEURE = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Tunis" });

/** Cours en direct des classes d'une matière de l'enseignant : démarrer, suivre, terminer. Hors formule, ou pour une matière qu'il n'enseigne pas : introuvable. */
export default async function DirectPage({ params }: { params: Promise<{ matiereId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const [{ matiereId }, t, langue] = await Promise.all([params, getTranslations("direct"), getLocale()]);
  const matiere = await coursDeLaMatiere(etablissementId, acces.id, matiereId);
  if (!matiere) notFound();
  const cours = await Promise.all(
    matiere.cours.map(async (c) => ({
      ...c,
      suivi: c.coursId ? await suiviDuCours(etablissementId, acces.id, c.coursId) : null,
      tableau: c.coursId ? await tableauDeLEnseignant(etablissementId, acces.id, c.coursId) : null,
    }))
  );

  // Visio intégrée : l'enseignant entre en modérateur dans la salle de SES cours en direct (vérifiés par suiviDuCours).
  // Classe virtuelle (LiveKit) d'abord ; JaaS seulement si elle n'est pas réglée.
  const classeVirtuelle = classeVirtuelleOuverte();
  const integree = classeVirtuelle || jaasIntegree();
  const moi = integree && !classeVirtuelle ? await prisma.user.findUnique({ where: { id: acces.id }, select: { nom: true, prenom: true, nomAr: true, prenomAr: true } }) : null;
  const salle = (coursId: string) => (moi && !acces.isDemo ? accesALaSalle(coursId, { id: acces.id, nom: nomCompletLocalise(langue, moi), moderateur: true }) : null);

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
          {c.suivi?.etat.enCours && classeVirtuelle && (
            <Link href={`/enseignant/direct/${c.suivi.id}`} className="btn-primary w-fit">
              <Video className="h-4 w-4" aria-hidden />
              {t("ouvrirClasse")}
            </Link>
          )}
          {c.suivi?.etat.enCours && !classeVirtuelle && salle(c.suivi.id) && <SalleVisio acces={salle(c.suivi.id)!} titre={`${nomLocalise(langue, matiere.matiere)} · ${c.classe.nom}`} />}
          {c.suivi?.etat.enCours ? (
            // Seuls l'identifiant et le nom affiché de chaque élève partent vers le navigateur.
            <SuiviDirect
              key={c.suivi.id}
              coursId={c.suivi.id}
              eleves={c.suivi.eleves.map((e) => ({ id: e.id, nom: nomCompletLocalise(langue, e) }))}
              initial={c.suivi.etat}
              lienVisio={integree ? null : c.lienVisio}
              depuis={HEURE.format(c.suivi.ouvertLe)}
            />
          ) : c.lienVisio || integree ? (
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
          {/* Document interactif montré à la classe pendant le cours, et tableau où l'enseignant trace. */}
          {c.suivi?.etat.enCours && c.tableau && (
            <div className="flex flex-col gap-2 border-t border-space-border pt-4">
              <h3 className="eyebrow">{t("tableau.titreBloc")}</h3>
              {c.tableau.disponibles.length === 0 ? (
                <p className="text-sm text-ink-secondary">
                  {t("tableau.aucunDisponible")}{" "}
                  <Link href={`${adresseMatiere(matiere.matiere.id)}/fiches`} className="font-bold text-ink-primary underline">{t("tableau.versDocuments")}</Link>
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <FormulaireAction action={montrerFicheAction} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="coursId" value={c.tableau.coursId} />
                    <select name="ficheId" defaultValue={c.tableau.ficheId ?? ""} aria-label={t("tableau.choisir")} className="input w-auto max-w-xs" disabled={acces.isDemo}>
                      <option value="">{t("tableau.aucun")}</option>
                      {c.tableau.disponibles.map((f) => (
                        <option key={f.id} value={f.id}>{f.titre}</option>
                      ))}
                    </select>
                    <button type="submit" className="btn-secondary" disabled={acces.isDemo}>{t("tableau.montrer")}</button>
                  </FormulaireAction>
                  {c.tableau.ficheId && <Link href={`${adresseMatiere(matiere.matiere.id)}/direct/${c.tableau.coursId}`} className="btn-primary">{t("tableau.ouvrir")}</Link>}
                </div>
              )}
              <p className="text-xs text-ink-muted">{t("tableau.aide")}</p>
            </div>
          )}
        </section>
      ))}
      <p className="text-xs text-ink-muted">{t("duree", { heures: DUREE_MAX_COURS_MS / 3_600_000 })}</p>
    </div>
  );
}
