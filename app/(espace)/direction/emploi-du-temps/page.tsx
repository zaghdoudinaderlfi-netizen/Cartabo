import Link from "next/link";
import { Trash2 } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { coursDeLaClasse, edtDeLaClasse } from "@/lib/edt";
import { lireCadreEdt } from "@/lib/edt-generation";
import { DUREES_EDT, HEURE_DEBUT_MIN, HEURE_FIN_MAX, JOURS_EDT, SALLE_MAX, jourDeLaSemaine } from "@/lib/edt-regles";
import { aujourdHui } from "@/lib/absences-regles";
import { anneeCourante, listerClasses } from "@/lib/structure";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { enCase } from "@/components/edt/cases";
import { GrilleEdt, nomDuJour } from "@/components/edt/grille-edt";
import { ajouterCreneauAction, supprimerCreneauAction } from "../../edt-actions";

// Emploi du temps : la direction choisit une classe et y place ses cours.
export default async function EmploiDuTempsDirectionPage({ searchParams }: { searchParams: Promise<{ classe?: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);
  const [t, langue, annee, { classe: demandee }] = await Promise.all([getTranslations("edt"), getLocale(), anneeCourante(etablissementId), searchParams]);
  const classes = annee ? await listerClasses(etablissementId, annee.id) : [];
  // La classe vient de l'adresse : on ne retient qu'une classe de l'établissement.
  const classe = classes.find((c) => c.id === demandee) ?? classes[0];
  const [creneaux, cours, cadre] = await Promise.all([classe ? edtDeLaClasse(etablissementId, classe.id) : [], classe ? coursDeLaClasse(etablissementId, classe.id) : [], lireCadreEdt(etablissementId)]);
  const heures = Array.from({ length: HEURE_FIN_MAX - HEURE_DEBUT_MIN }, (_, i) => HEURE_DEBUT_MIN + i);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("direction.intro")}</p>
      </div>

      {classes.length > 0 && (
        <section className="card flex animate-fade-in-up flex-wrap items-center gap-x-4 gap-y-2 p-4">
          <p className="min-w-0 flex-1 text-sm text-ink-secondary">{t("generateur.lienAide")}</p>
          <Link href="/direction/emploi-du-temps/generateur" className="btn-primary">{t("generateur.lien")}</Link>
        </section>
      )}

      {classes.length === 0 ? (
        <p className="card p-6 text-sm text-ink-muted">{t("direction.aucuneClasse")}</p>
      ) : (
        <>
          <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("direction.classes")}>
            {classes.map((c) => (
              <Link key={c.id} href={`/direction/emploi-du-temps?classe=${c.id}`} aria-current={c.id === classe?.id ? "page" : undefined} className={c.id === classe?.id ? "btn-primary" : "btn-secondary"}>
                {isoler(c.nom)}
              </Link>
            ))}
          </nav>

          {classe && (
            <fieldset disabled={acces.isDemo} className="contents">
              <section className="card animate-fade-in-up p-6">
                <h2 className="section-title mb-1">{t("direction.ajouter", { classe: isoler(classe.nom) })}</h2>
                {cours.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    {t("direction.aucunCours")}{" "}
                    <Link href={`/direction/classes/${classe.id}`} className="font-bold text-vert hover:underline">{t("direction.affecter")}</Link>
                  </p>
                ) : (
                  <FormulaireAction action={ajouterCreneauAction} className="mt-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    <label className="col-span-2 flex flex-col gap-1">
                      <span className="field-label">{t("cours")}</span>
                      <select name="enseignementId" required className="input">
                        {cours.map((c) => (
                          <option key={c.id} value={c.id}>{nomLocalise(langue, c.matiere)} — {nomCompletLocalise(langue, c.enseignant)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="field-label">{t("jour")}</span>
                      <select name="jour" required className="input">
                        {JOURS_EDT.map((j) => (
                          <option key={j} value={j}>{nomDuJour(langue, j)}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="field-label">{t("debut")}</span>
                      <select name="heure" required className="input" dir="ltr">
                        {heures.map((h) => (
                          <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="field-label">{t("duree")}</span>
                      <select name="duree" required className="input">
                        {DUREES_EDT.map((d) => (
                          <option key={d} value={d}>{t("heures", { n: d })}</option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="field-label">{t("salle")}</span>
                      <input name="salle" maxLength={SALLE_MAX} className="input" dir="auto" />
                    </label>
                    <button type="submit" className="btn-primary col-span-2 sm:col-span-1">{t("direction.placer")}</button>
                  </FormulaireAction>
                )}
              </section>

              <GrilleEdt
                langue={langue}
                aujourdHui={jourDeLaSemaine(aujourdHui())}
                cadre={cadre}
                vide={t("direction.vide")}
                cases={creneaux.map((c) => ({
                  ...enCase(langue, c, "classe"),
                  action: !acces.isDemo && (
                    <form action={supprimerCreneauAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <button type="submit" aria-label={t("direction.retirer", { cours: nomLocalise(langue, c.enseignement.matiere) })} title={t("direction.retirer", { cours: nomLocalise(langue, c.enseignement.matiere) })} className="flex h-6 w-6 items-center justify-center rounded-full bg-white/80 text-ink-secondary opacity-0 transition-opacity hover:text-erreur-texte focus:opacity-100 group-hover:opacity-100 max-md:opacity-100">
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      </button>
                    </form>
                  ),
                }))}
              />
            </fieldset>
          )}
        </>
      )}
    </div>
  );
}
