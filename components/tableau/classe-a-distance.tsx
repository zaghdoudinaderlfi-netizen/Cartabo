import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Video } from "lucide-react";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { nomLocalise } from "@/i18n/config";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { classeADistanceDeLEleve, classeADistanceDesEnfants } from "@/lib/tableau-de-bord";
import { IconeModule } from "@/components/ui/icone-module";

type Salles = Awaited<ReturnType<typeof classeADistanceDeLEleve>>;

/**
 * Salles de visioconférence ouvertes par les enseignants : pour l'élève, celles
 * de sa classe ; pour le parent, celles des classes de ses enfants. Rien ne
 * s'affiche tant qu'aucun enseignant n'a donné de lien. La page appelle sa
 * garde de rôle AVANT de rendre ce composant.
 */
export async function ClasseADistance({ acces }: { acces: Acces }) {
  const etablissementId = etablissementDe(acces);
  const [t, langue] = await Promise.all([getTranslations("tableau.visio"), getLocale()]);
  const groupes: { titre: string | null; salles: Salles }[] =
    acces.role === "PARENT"
      ? (await classeADistanceDesEnfants(etablissementId, acces.id)).map((g) => ({ titre: nomCompletLocalise(langue, g.eleve), salles: g.salles }))
      : [{ titre: null, salles: await classeADistanceDeLEleve(etablissementId, acces.id) }];
  if (groupes.every((g) => g.salles.length === 0)) return null;

  return (
    <section className="card animate-fade-in-up p-5">
      <h2 className="section-title mb-1 flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-mod-cours-fond text-mod-cours">
          <IconeModule icone={Video} />
        </span>
        {t("titre")}
      </h2>
      <p className="mb-3 text-sm text-ink-secondary">{t(acces.role === "PARENT" ? "introParent" : "introEleve")}</p>
      {groupes.filter((g) => g.salles.length > 0).map((g) => (
        <div key={g.titre ?? "eleve"}>
          {g.titre && <p className="eyebrow mt-3">{g.titre}</p>}
          <ul className="flex flex-col divide-y divide-space-border">
            {g.salles.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold text-ink-primary">
                    {nomLocalise(langue, s.matiere)}
                    {s.enDirect && (
                      <span className="badge-succes gap-1.5">
                        <span className="h-2 w-2 rounded-full bg-current" aria-hidden />
                        {t("enDirect")}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-ink-muted">{t("avec", { nom: nomCompletLocalise(langue, s.enseignant) })}</p>
                </div>
                {/* Pendant un cours en direct, l'élève passe par sa page du cours : il y est noté présent et peut lever la main. */}
                {s.enDirect && acces.role === "ELEVE" ? (
                  <Link href="/eleve/direct" className="btn-primary">{t("participer")}</Link>
                ) : (
                  <a href={s.lienVisio!} target="_blank" rel="noopener noreferrer" className="btn-primary">{t("rejoindre")}</a>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="mt-3 text-xs text-ink-muted">{t("externe")}</p>
    </section>
  );
}
