import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Radio, Video } from "lucide-react";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { coursDeLaMatiere } from "@/lib/direct";
import { classeVirtuelleOuverte } from "@/lib/livekit";
import { prisma } from "@/lib/prisma";
import { adresseMatiere } from "@/components/tableau/tableau-enseignant";
import { demarrerEtEntrerAction } from "@/app/(espace)/enseignant/direct-actions";
import { OngletsStudio } from "@/components/studio/onglets-studio";

/** Classe virtuelle : toutes les classes de l'enseignant, pour démarrer un cours à distance et y entrer en un clic. */
export default async function ClasseVirtuelleAccueilPage() {
  const acces = await exigerRole("ENSEIGNANT");
  const etablissementId = etablissementDe(acces);
  const [t, langue] = await Promise.all([getTranslations("classe.hub"), getLocale()]);
  const matiereIds = await prisma.enseignement.findMany({
    where: { enseignantId: acces.id, classe: { etablissementId, anneeScolaire: { courante: true } } },
    distinct: ["matiereId"],
    select: { matiereId: true },
  });
  const matieres = (await Promise.all(matiereIds.map((m) => coursDeLaMatiere(etablissementId, acces.id, m.matiereId)))).filter((m) => m !== null);
  const ouverte = classeVirtuelleOuverte();

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <OngletsStudio actif="direct" />
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-secondary">{t("intro")}</p>
        <Link href="/enseignant/direct/apercu?vue=prof" className="link-muted mt-2 inline-block text-sm">{t("apercu")}</Link>
      </div>
      {!ouverte ? (
        <p className="card p-5 text-sm text-ink-secondary">{t("nonReglee")}</p>
      ) : matieres.length === 0 ? (
        <p className="card p-5 text-sm text-ink-secondary">{t("aucunCours")}</p>
      ) : (
        matieres.map((m) => (
          <section key={m.matiere.id} className="card animate-fade-in-up flex flex-col gap-1 p-5">
            <h2 className="section-title mb-2">{nomLocalise(langue, m.matiere)}</h2>
            <ul className="flex flex-col divide-y divide-space-border">
              {m.cours.map((c) => (
                <li key={c.enseignementId} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="min-w-0 flex-1 font-bold text-ink-primary">{isoler(c.classe.nom)}</span>
                  {c.coursId ? (
                    <>
                      <span className="badge-succes h-8 gap-1.5 px-2"><Radio className="h-4 w-4" aria-hidden />{t("enDirect")}</span>
                      <Link href={`${adresseMatiere(m.matiere.id)}/direct`} className="btn-secondary">{t("suivi")}</Link>
                      <Link href={`/enseignant/direct/${c.coursId}`} className="btn-primary"><Video className="h-4 w-4" aria-hidden />{t("entrer")}</Link>
                    </>
                  ) : (
                    <form action={demarrerEtEntrerAction}>
                      <input type="hidden" name="enseignementId" value={c.enseignementId} />
                      <button type="submit" className="btn-primary" disabled={acces.isDemo}><Video className="h-4 w-4" aria-hidden />{t("demarrerEtEntrer")}</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
