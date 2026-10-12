import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { isoler, nomLocalise } from "@/i18n/config";
import { enseignantsDuGenerateur, indisponibilitesDe, lireCadreEdt, proposerEdt, volumesDeLaClasse } from "@/lib/edt-generation";
import { HEURES_HEBDO_MAX, SEANCE_MAX, heuresOuvertes, lireGraine, lireMode } from "@/lib/edt-generateur";
import { HEURE_DEBUT_MIN, HEURE_FIN_MAX, JOURS_EDT, teinteDe } from "@/lib/edt-regles";
import { anneeCourante, listerClasses } from "@/lib/structure";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { GrilleEdt, nomDuJour, type CaseEdt } from "@/components/edt/grille-edt";
import { appliquerEdtAction, copierVolumesAction, effacerCoursGeneresAction, enregistrerCadreAction, enregistrerIndisponibilitesAction, enregistrerVolumesAction } from "../../../edt-generateur-actions";

const PAGE = "/direction/emploi-du-temps/generateur";
const ETAPES = ["cadre", "heures", "enseignants", "proposition"] as const;
type Etape = (typeof ETAPES)[number];
const heure = (h: number) => `${String(h).padStart(2, "0")}:00`;

// Générateur d'emploi du temps : la direction règle le cadre de la semaine, les
// heures de chaque cours et les indisponibilités, puis relit la proposition
// avant de l'appliquer. Rien n'est écrit dans l'emploi du temps avant « Appliquer ».
export default async function GenerateurEdtPage({ searchParams }: { searchParams: Promise<{ etape?: string; classe?: string; enseignant?: string; graine?: string; mode?: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);
  const [t, langue, annee, demande] = await Promise.all([getTranslations("edt.generateur"), getLocale(), anneeCourante(etablissementId), searchParams]);
  const etape: Etape = ETAPES.find((e) => e === demande.etape) ?? "cadre";
  const classes = annee ? await listerClasses(etablissementId, annee.id) : [];
  // La classe vient de l'adresse : on ne retient qu'une classe de l'établissement.
  const classe = classes.find((c) => c.id === demande.classe) ?? classes[0];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/direction/emploi-du-temps" className="link-muted mb-1 block w-fit text-sm">{t("retour")}</Link>
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("etapes")}>
        {ETAPES.map((e, i) => (
          <Link key={e} href={`${PAGE}?etape=${e}`} aria-current={e === etape ? "step" : undefined} className={e === etape ? "btn-primary" : "btn-secondary"}>
            <span dir="ltr">{i + 1}.</span> {t(`etape.${e}`)}
          </Link>
        ))}
      </nav>

      <fieldset disabled={acces.isDemo} className="contents">
        {etape === "cadre" && <Cadre etablissementId={etablissementId} langue={langue} />}
        {etape === "heures" && (classe ? <Heures etablissementId={etablissementId} langue={langue} classes={classes} classe={classe} /> : <p className="card p-6 text-sm text-ink-muted">{t("aucuneClasse")}</p>)}
        {etape === "enseignants" && <Enseignants etablissementId={etablissementId} langue={langue} demande={demande.enseignant} />}
        {etape === "proposition" && <Proposition etablissementId={etablissementId} langue={langue} classes={classes} classe={classe} graine={lireGraine(demande.graine)} mode={lireMode(demande.mode)} demo={acces.isDemo} />}
      </fieldset>
    </div>
  );
}

async function Cadre({ etablissementId, langue }: { etablissementId: string; langue: string }) {
  const [t, cadre] = await Promise.all([getTranslations("edt.generateur"), lireCadreEdt(etablissementId)]);
  const debuts = Array.from({ length: HEURE_FIN_MAX - HEURE_DEBUT_MIN }, (_, i) => HEURE_DEBUT_MIN + i);
  const fins = debuts.map((h) => h + 1);
  const choixHeure = (nom: string, valeur: number, heures: number[]) => (
    <label className="flex flex-col gap-1">
      <span className="field-label">{t(`cadre.${nom}`)}</span>
      <select name={nom} defaultValue={valeur} className="input" dir="ltr">
        {heures.map((h) => (
          <option key={h} value={h}>{heure(h)}</option>
        ))}
      </select>
    </label>
  );
  const choixJours = (nom: "jours" | "apresMidisLibres", coches: number[]) => (
    <fieldset>
      <legend className="field-label mb-1">{t(`cadre.${nom}`)}</legend>
      <div className="flex flex-wrap gap-2">
        {JOURS_EDT.map((j) => (
          <label key={j} className="flex min-h-11 items-center gap-2 rounded-lg border border-space-border px-3 text-sm font-semibold text-ink-primary">
            <input type="checkbox" name={nom} value={j} defaultChecked={coches.includes(j)} className="h-4 w-4 accent-vert" />
            {nomDuJour(langue, j)}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <section className="card animate-fade-in-up p-6">
      <h2 className="section-title mb-1">{t("cadre.titre")}</h2>
      <p className="mb-4 text-sm text-ink-secondary">{t("cadre.aide")}</p>
      <FormulaireAction action={enregistrerCadreAction} className="flex flex-col gap-5">
        {choixJours("jours", cadre.jours)}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {choixHeure("debut", cadre.debut, debuts)}
          {choixHeure("pauseDebut", cadre.pauseDebut, debuts)}
          {choixHeure("pauseFin", cadre.pauseFin, debuts)}
          {choixHeure("fin", cadre.fin, fins)}
          <label className="flex flex-col gap-1">
            <span className="field-label">{t("cadre.maxParJour")}</span>
            <input type="number" name="maxParJour" min={1} max={HEURE_FIN_MAX - HEURE_DEBUT_MIN} defaultValue={cadre.maxParJour} required className="input" dir="ltr" />
          </label>
        </div>
        <p className="-mt-3 text-xs text-ink-muted">{t("cadre.aidePause")}</p>
        {choixJours("apresMidisLibres", cadre.apresMidisLibres)}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary w-fit">{t("enregistrer")}</button>
          <Link href={`${PAGE}?etape=heures`} className="btn-ghost">{t("suivant")}</Link>
        </div>
      </FormulaireAction>
    </section>
  );
}

async function Heures({ etablissementId, langue, classes, classe }: { etablissementId: string; langue: string; classes: { id: string; nom: string }[]; classe: { id: string; nom: string } }) {
  const [t, cadre, cours] = await Promise.all([getTranslations("edt.generateur"), lireCadreEdt(etablissementId), volumesDeLaClasse(etablissementId, classe.id)]);
  const total = cours.reduce((somme, c) => somme + c.heuresHebdo, 0);
  const capacite = JOURS_EDT.reduce((somme, j) => somme + Math.min(heuresOuvertes(cadre, j).length, cadre.maxParJour), 0);

  return (
    <>
      <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("classes")}>
        {classes.map((c) => (
          <Link key={c.id} href={`${PAGE}?etape=heures&classe=${c.id}`} aria-current={c.id === classe.id ? "page" : undefined} className={c.id === classe.id ? "btn-primary" : "btn-secondary"}>
            {isoler(c.nom)}
          </Link>
        ))}
      </nav>
      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-1">{t("heures.titre", { classe: isoler(classe.nom) })}</h2>
        <p className="mb-4 text-sm text-ink-secondary">{t("heures.aide")}</p>
        {cours.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {t("heures.aucunCours")}{" "}
            <Link href={`/direction/classes/${classe.id}`} className="font-bold text-vert hover:underline">{t("heures.affecter")}</Link>
          </p>
        ) : (
          <>
            <FormulaireAction action={enregistrerVolumesAction} className="flex flex-col gap-4">
              <input type="hidden" name="classeId" value={classe.id} />
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm text-ink-primary">
                  <thead>
                    <tr className="text-xs text-ink-secondary">
                      <th className="py-2 pe-3 text-start font-semibold">{t("heures.matiere")}</th>
                      <th className="py-2 pe-3 text-start font-semibold">{t("heures.enseignant")}</th>
                      <th className="py-2 pe-3 text-start font-semibold">{t("heures.parSemaine")}</th>
                      <th className="py-2 pe-3 text-start font-semibold">{t("heures.seance")}</th>
                      <th className="py-2 text-start font-semibold">{t("heures.dejaPlacees")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cours.map((c) => (
                      <tr key={c.id} className="border-t border-space-border">
                        <td className="py-2 pe-3 font-bold" dir="auto">{nomLocalise(langue, c.matiere)}</td>
                        <td className="py-2 pe-3 text-ink-secondary" dir="auto">{nomCompletLocalise(langue, c.enseignant)}</td>
                        <td className="py-2 pe-3">
                          <input type="number" name={`heures:${c.id}`} min={0} max={HEURES_HEBDO_MAX} defaultValue={c.heuresHebdo} aria-label={`${t("heures.parSemaine")} — ${nomLocalise(langue, c.matiere)}`} className="input w-20" dir="ltr" />
                        </td>
                        <td className="py-2 pe-3">
                          <select name={`seance:${c.id}`} defaultValue={c.seanceEdt} aria-label={`${t("heures.seance")} — ${nomLocalise(langue, c.matiere)}`} className="input w-24">
                            {Array.from({ length: SEANCE_MAX }, (_, i) => i + 1).map((d) => (
                              <option key={d} value={d}>{t("nHeures", { n: d })}</option>
                            ))}
                          </select>
                        </td>
                        <td className={`py-2 ${c.heuresPlacees > c.heuresHebdo ? "font-bold text-attention-texte" : "text-ink-secondary"}`}>{t("nHeures", { n: c.heuresPlacees })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className={`text-sm ${total > capacite ? "font-bold text-erreur-texte" : "text-ink-secondary"}`}>{t(total > capacite ? "heures.totalTrop" : "heures.total", { total, capacite })}</p>
              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" className="btn-primary w-fit">{t("enregistrer")}</button>
                <Link href={`${PAGE}?etape=enseignants`} className="btn-ghost">{t("suivant")}</Link>
              </div>
            </FormulaireAction>
            {classes.length > 1 && (
              <FormulaireAction action={copierVolumesAction} confirmation={t("heures.copierConfirmation", { classe: classe.nom })} className="mt-5 flex flex-wrap items-center gap-3 border-t border-space-border pt-4">
                <input type="hidden" name="classeId" value={classe.id} />
                <button type="submit" className="btn-secondary">{t("heures.copier")}</button>
                <span className="text-xs text-ink-muted">{t("heures.copierAide")}</span>
              </FormulaireAction>
            )}
          </>
        )}
      </section>
    </>
  );
}

async function Enseignants({ etablissementId, langue, demande }: { etablissementId: string; langue: string; demande?: string }) {
  const [t, cadre, enseignants] = await Promise.all([getTranslations("edt.generateur"), lireCadreEdt(etablissementId), enseignantsDuGenerateur(etablissementId)]);
  if (enseignants.length === 0) return <p className="card p-6 text-sm text-ink-muted">{t("enseignants.aucun")}</p>;
  const choisi = enseignants.find((e) => e.enseignant.id === demande) ?? enseignants[0];
  const indisponibles = new Set((await indisponibilitesDe(etablissementId, choisi.enseignant.id)).map((i) => `${i.jour}-${i.heure}`));
  const ouvertes = new Map(cadre.jours.map((j) => [j, heuresOuvertes(cadre, j)]));
  const heures = [...new Set([...ouvertes.values()].flat())].sort((a, b) => a - b);
  const totalOuvert = [...ouvertes.values()].reduce((somme, h) => somme + h.length, 0);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <section className="card animate-fade-in-up overflow-hidden">
        <ul className="divide-y divide-space-border">
          {enseignants.map((e) => (
            <li key={e.enseignant.id}>
              <Link href={`${PAGE}?etape=enseignants&enseignant=${e.enseignant.id}`} aria-current={e === choisi ? "page" : undefined} className={`flex flex-col px-4 py-2.5 hover:bg-sauge/50 ${e === choisi ? "bg-sauge" : ""}`}>
                <span className="truncate text-sm font-bold text-ink-primary" dir="auto">{nomCompletLocalise(langue, e.enseignant)}</span>
                <span className={`text-xs ${e.heures > totalOuvert - e.indisponibles ? "font-bold text-erreur-texte" : "text-ink-muted"}`}>{t("enseignants.charge", { heures: e.heures, indisponibles: e.indisponibles })}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-1" dir="auto">{t("enseignants.titre", { nom: nomCompletLocalise(langue, choisi.enseignant) })}</h2>
        <p className="mb-4 text-sm text-ink-secondary">{t("enseignants.aide")}</p>
        <FormulaireAction key={choisi.enseignant.id} action={enregistrerIndisponibilitesAction} className="flex flex-col gap-4">
          <input type="hidden" name="enseignantId" value={choisi.enseignant.id} />
          <div className="overflow-x-auto">
            <table className="text-sm text-ink-primary">
              <thead>
                <tr>
                  <td />
                  {cadre.jours.map((j) => (
                    <th key={j} scope="col" className="px-1 pb-2 text-center text-xs font-bold uppercase text-ink-secondary">{nomDuJour(langue, j, "short")}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heures.map((h) => (
                  <tr key={h}>
                    <th scope="row" className="pe-2 text-end text-xs font-semibold text-ink-muted" dir="ltr">{heure(h)}</th>
                    {cadre.jours.map((j) => (
                      <td key={j} className="p-0.5">
                        {ouvertes.get(j)!.includes(h) ? (
                          <label className="case-indisponible flex h-9 w-14 cursor-pointer items-center justify-center rounded-lg border border-space-border">
                            <input type="checkbox" name="case" value={`${j}-${h}`} defaultChecked={indisponibles.has(`${j}-${h}`)} aria-label={`${nomDuJour(langue, j)} ${heure(h)}`} className="h-4 w-4 accent-[#B9572A]" />
                          </label>
                        ) : (
                          <span aria-hidden className="block h-9 w-14 rounded-lg bg-space-surface2" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="btn-primary w-fit">{t("enregistrer")}</button>
            <Link href={`${PAGE}?etape=proposition`} className="btn-ghost">{t("suivant")}</Link>
          </div>
        </FormulaireAction>
      </section>
    </div>
  );
}

async function Proposition({ etablissementId, langue, classes, classe, graine, mode, demo }: { etablissementId: string; langue: string; classes: { id: string; nom: string }[]; classe?: { id: string; nom: string }; graine: number; mode: "completer" | "refaire"; demo: boolean }) {
  const [t, donnees] = await Promise.all([getTranslations("edt.generateur"), proposerEdt(etablissementId, { graine, mode })]);
  const { proposition, cours, gardes, alertes } = donnees;
  const parId = new Map(cours.map((c) => [c.id, c]));
  const nomClasse = new Map(cours.map((c) => [c.classe.id, c.classe.nom]));
  const nomEnseignant = new Map(cours.map((c) => [c.enseignant.id, nomCompletLocalise(langue, c.enseignant)]));
  const adresse = (parametres: Record<string, string | number | undefined>) => `${PAGE}?${new URLSearchParams(Object.entries({ etape: "proposition", classe: classe?.id, graine, mode, ...parametres }).flatMap(([cle, valeur]) => (valeur === undefined ? [] : [[cle, String(valeur)]])))}`;
  const nonPlacees = proposition.heuresAPlacer - proposition.heuresPlacees;

  const enCase = (c: { enseignementId: string; jour: number; heure: number; duree: number; salle?: string }, id: string, propose: boolean): CaseEdt[] => {
    const detail = parId.get(c.enseignementId);
    if (!detail || detail.classe.id !== classe?.id) return [];
    return [{ id, jour: c.jour, heure: c.heure, duree: c.duree, salle: c.salle ?? "", teinte: teinteDe(detail.matiere.id), titre: nomLocalise(langue, detail.matiere), sousTitre: nomCompletLocalise(langue, detail.enseignant), pastille: propose ? { texte: t("proposition.propose"), ton: "ok" } : undefined }];
  };
  const cases = [...gardes.flatMap((c) => enCase(c, c.id, false)), ...proposition.places.flatMap((p, i) => enCase(p, `p${i}`, true))];

  return (
    <>
      {(alertes.length > 0 || donnees.sansHeures > 0) && (
        <section className="card animate-fade-in-up border-s-4 border-attention-texte p-5">
          <h2 className="section-title mb-2">{t("proposition.avant")}</h2>
          <ul className="flex list-disc flex-col gap-1 ps-5 text-sm text-ink-primary">
            {donnees.sansHeures > 0 && (
              <li>
                {t("proposition.sansHeures", { n: donnees.sansHeures })}{" "}
                <Link href={`${PAGE}?etape=heures`} className="font-bold text-vert hover:underline">{t("etape.heures")}</Link>
              </li>
            )}
            {alertes.map((a) => (
              <li key={`${a.type}-${a.id}`} dir="auto">
                {t(`proposition.alerte.${a.type}`, { nom: a.type === "classe" ? (nomClasse.get(a.id) ?? "") : (nomEnseignant.get(a.id) ?? ""), heures: a.heures, capacite: a.capacite })}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card animate-fade-in-up p-6">
        <h2 className="section-title mb-1">{t("proposition.titre")}</h2>
        <p className="mb-4 text-sm text-ink-secondary">{t(mode === "refaire" ? "proposition.aideRefaire" : "proposition.aide")}</p>
        {proposition.heuresAPlacer === 0 ? (
          <p className="text-sm text-ink-primary">
            {t(gardes.length > 0 ? "proposition.toutPlace" : "proposition.rienAPlacer")}{" "}
            <Link href="/direction/emploi-du-temps" className="font-bold text-vert hover:underline">{t("proposition.voir")}</Link>
          </p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { cle: "placees", valeur: `${proposition.heuresPlacees} / ${proposition.heuresAPlacer}`, alerte: false },
                { cle: "nonPlacees", valeur: String(nonPlacees), alerte: nonPlacees > 0 },
                { cle: "trousClasses", valeur: String(proposition.trousClasses), alerte: false },
                { cle: "trousEnseignants", valeur: String(proposition.trousEnseignants), alerte: false },
              ].map((s) => (
                <div key={s.cle} className={`rounded-xl border p-3 ${s.alerte ? "border-erreur-texte bg-erreur-fond" : "border-space-border"}`}>
                  <dt className="text-xs font-semibold text-ink-secondary">{t(`proposition.stat.${s.cle}`)}</dt>
                  <dd className="font-heading text-2xl font-bold text-ink-primary" dir="ltr">{s.valeur}</dd>
                </div>
              ))}
            </dl>

            {proposition.nonPlaces.length > 0 && (
              <div className="mt-4 rounded-xl bg-erreur-fond p-4">
                <h3 className="mb-2 text-sm font-bold text-erreur-texte">{t("proposition.nonPlaces")}</h3>
                <ul className="flex flex-col gap-1 text-sm text-ink-primary">
                  {proposition.nonPlaces.map((n, i) => {
                    const detail = parId.get(n.enseignementId);
                    return (
                      <li key={i} dir="auto">
                        <span className="font-bold">{detail ? `${nomLocalise(langue, detail.matiere)} — ${detail.classe.nom}` : ""}</span>
                        {detail ? ` (${nomCompletLocalise(langue, detail.enseignant)})` : ""} · {t("nHeures", { n: n.duree })} · {t(`proposition.raison.${n.raison}`)}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {!demo && (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                {proposition.heuresPlacees > 0 && (
                  <FormulaireAction action={appliquerEdtAction} confirmation={t(mode === "refaire" ? "proposition.confirmerRefaire" : "proposition.confirmer", { n: proposition.places.length })}>
                    <input type="hidden" name="graine" value={graine} />
                    <input type="hidden" name="mode" value={mode} />
                    <button type="submit" className="btn-primary">{t("proposition.appliquer")}</button>
                  </FormulaireAction>
                )}
                <Link href={adresse({ graine: (graine % 99999) + 1 })} className="btn-secondary">{t("proposition.autre")}</Link>
              </div>
            )}
          </>
        )}

        {donnees.generes > 0 && !demo && (
          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-space-border pt-4">
            <span className="text-sm text-ink-secondary">{t("proposition.generes", { n: donnees.generes })}</span>
            <Link href={adresse({ mode: mode === "refaire" ? "completer" : "refaire", graine: 1 })} className="btn-secondary">{t(mode === "refaire" ? "proposition.modeCompleter" : "proposition.modeRefaire")}</Link>
            <FormulaireAction action={effacerCoursGeneresAction} confirmation={t("proposition.effacerConfirmation", { n: donnees.generes })}>
              <button type="submit" className="btn-danger">{t("proposition.effacer")}</button>
            </FormulaireAction>
          </div>
        )}
      </section>

      {classe && proposition.heuresAPlacer > 0 && (
        <>
          <nav className="flex flex-wrap gap-2 animate-fade-in-up" aria-label={t("classes")}>
            {classes.map((c) => (
              <Link key={c.id} href={adresse({ classe: c.id })} aria-current={c.id === classe.id ? "page" : undefined} className={c.id === classe.id ? "btn-primary" : "btn-secondary"}>
                {isoler(c.nom)}
              </Link>
            ))}
          </nav>
          <GrilleEdt langue={langue} cadre={donnees.cadre} vide={t("proposition.classeVide")} cases={cases} />
        </>
      )}
    </>
  );
}
