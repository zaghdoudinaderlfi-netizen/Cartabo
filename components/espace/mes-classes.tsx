import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import type { Acces } from "@/lib/acces";
import { etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { listerEnseignementsDe } from "@/lib/absences";

/**
 * Classes de l'enseignant connecté pour l'année en cours, avec un lien par
 * classe (appel, cahier de textes, notes). La page appelle sa garde de rôle
 * AVANT de rendre ce composant, et lui passe l'accès obtenu.
 */
export async function MesClasses({ acces, base, libelle }: { acces: Acces; /** Ex. « /enseignant/appel ». */ base: string; libelle: string }) {
  const [t, langue, enseignements] = await Promise.all([
    getTranslations("absences.appel"),
    getLocale(),
    listerEnseignementsDe(etablissementDe(acces), acces.id),
  ]);

  // Une ligne par classe, avec les matières que l'enseignant y porte.
  const classes = new Map<string, { id: string; nom: string; eleves: number; matieres: string[] }>();
  for (const e of enseignements) {
    const classe = classes.get(e.classe.id) ?? { id: e.classe.id, nom: e.classe.nom, eleves: e.classe._count.eleves, matieres: [] };
    classe.matieres.push(nomLocalise(langue, e.matiere));
    classes.set(e.classe.id, classe);
  }

  return (
    <section className="card animate-fade-in-up p-6">
      <h2 className="section-title mb-4">{t("mesClasses")}</h2>
      {classes.size === 0 ? (
        <p className="text-sm text-ink-muted">{t("aucuneClasse")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-space-border">
          {[...classes.values()].map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-primary">{isoler(c.nom)}</p>
                <p className="text-sm text-ink-secondary">{c.matieres.join(" · ")}</p>
                <p className="text-xs text-ink-muted">{t("nbEleves", { n: c.eleves })}</p>
              </div>
              <Link href={`${base}/${c.id}`} className="btn-primary">{libelle}</Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
