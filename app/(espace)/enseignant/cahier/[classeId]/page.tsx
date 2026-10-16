import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { aujourdHui } from "@/lib/absences-regles";
import { lireCahierDeLEnseignant } from "@/lib/cahier";
import { LONGUEUR_MAX_TEXTE } from "@/lib/cahier-regles";
import { dateIso } from "@/lib/structure-regles";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { EnvoiFichier } from "@/components/cours/envoi-fichier";
import { ListeFichiers, adressePieceJointe } from "@/components/cours/liste-fichiers";
import { FICHIERS_MAX_SEANCE } from "@/lib/cahier-fichiers";
import { ExerciceJoint } from "@/components/cahier/cahier-de-textes";
import { enregistrerSeanceAction, supprimerPieceJointeAction, supprimerSeanceAction } from "../../../cahier-actions";

export default async function CahierDUneClassePage({ params }: { params: Promise<{ classeId: string }> }) {
  const acces = await exigerRole("ENSEIGNANT");
  const [{ classeId }, t, tf, langue] = await Promise.all([params, getTranslations("cahier"), getTranslations("cours.fichiers"), getLocale()]);

  // La classe vient de l'adresse : elle n'est lue que si l'enseignant y enseigne.
  const cahier = await lireCahierDeLEnseignant(etablissementDe(acces), acces.id, classeId);
  if (!cahier) notFound();
  const { classe, matieres, seances, exercices } = cahier;

  const jour = aujourdHui();
  const bornes = { min: dateIso(classe.anneeScolaire.dateDebut), max: dateIso(classe.anneeScolaire.dateFin) };
  // Hors de l'année scolaire (vacances d'été), le champ date reste vide.
  const dateParDefaut = jour >= classe.anneeScolaire.dateDebut && jour <= classe.anneeScolaire.dateFin ? dateIso(jour) : "";

  /** Champs communs à l'ajout et à la modification d'une séance. */
  function Champs({ seance }: { seance?: (typeof seances)[number] }) {
    const travail = seance?.travaux[0];
    const exerciceJoint = travail?.lecon ? `lecon:${travail.lecon.id}` : travail?.quiz ? `quiz:${travail.quiz.id}` : travail?.fiche ? `fiche:${travail.fiche.id}` : "";
    // Exercices de la matière de la séance (ou de toutes ses matières pour une nouvelle séance).
    const proposes = exercices.filter((x) => !seance || x.matiereId === seance.matiere.id);
    const nomMatiere = (id: string) => nomLocalise(langue, matieres.find((m) => m.id === id) ?? { nom: "", nomAr: "" });
    return (
      <>
        <input type="hidden" name="classeId" value={classe.id} />
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("date")}</span>
          <input type="date" name="date" required defaultValue={seance ? dateIso(seance.date) : dateParDefaut} {...bornes} className="input" />
        </label>
        {seance || matieres.length === 1 ? (
          <div className="flex flex-col gap-1">
            <input type="hidden" name="matiereId" value={seance?.matiere.id ?? matieres[0].id} />
            <span className="field-label">{t("matiere")}</span>
            <span className="py-2 text-sm font-semibold text-ink-primary">{nomLocalise(langue, seance?.matiere ?? matieres[0])}</span>
          </div>
        ) : (
          <label className="flex flex-col gap-1">
            <span className="field-label">{t("matiere")}</span>
            <select name="matiereId" required className="input">
              {matieres.map((m) => (
                <option key={m.id} value={m.id}>{nomLocalise(langue, m)}</option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">{t("contenu")}</span>
          <textarea
            name="contenu"
            required
            rows={3}
            maxLength={LONGUEUR_MAX_TEXTE}
            defaultValue={seance?.contenu}
            placeholder={seance ? undefined : t("enseignant.contenuExemple")}
            className="input"
            dir="auto"
          />
        </label>
        <label className="flex flex-col gap-1 sm:col-span-2">
          <span className="field-label">{t("travail")}</span>
          <textarea
            name="travail"
            rows={2}
            maxLength={LONGUEUR_MAX_TEXTE}
            defaultValue={travail?.description}
            placeholder={seance ? undefined : t("enseignant.travailExemple")}
            className="input"
            dir="auto"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("pourLe")}</span>
          <input type="date" name="pourLe" defaultValue={travail ? dateIso(travail.pourLe) : ""} {...bornes} className="input" />
          {!seance && <span className="text-xs text-ink-muted">{t("enseignant.travailAide")}</span>}
        </label>
        {proposes.length > 0 && (
          <label className="flex flex-col gap-1">
            <span className="field-label">{t("exercice.joindre")}</span>
            <select name="exercice" defaultValue={exerciceJoint} className="input">
              <option value="">{t("exercice.aucun")}</option>
              {(["lecon", "quiz", "fiche"] as const).map((type) => {
                const liste = proposes.filter((x) => x.type === type);
                return liste.length === 0 ? null : (
                  <optgroup key={type} label={t(`exercice.types.${type}`)}>
                    {liste.map((x) => (
                      <option key={x.id} value={`${type}:${x.id}`}>
                        {matieres.length > 1 && !seance ? `${nomMatiere(x.matiereId)} · ${x.titre}` : x.titre}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
            <span className="text-xs text-ink-muted">{t("exercice.aide")}</span>
          </label>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <Link href="/enseignant/cahier" className="link-muted text-sm">← {t("enseignant.retourClasses")}</Link>
        <h1 className="page-title mt-1">
          {t("titre")} · {isoler(classe.nom)}
        </h1>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-4">{t("enseignant.nouvelle")}</h2>
          <FormulaireAction action={enregistrerSeanceAction} className="grid gap-3 sm:grid-cols-2">
            <Champs />
            <div className="flex items-end">
              <button type="submit" className="btn-primary">{t("enseignant.ajouter")}</button>
            </div>
          </FormulaireAction>
        </section>

        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("enseignant.mesSeances")}</h2>
          <p className="mb-4 text-xs text-ink-muted">{t("enseignant.piecesJointesAide", { n: FICHIERS_MAX_SEANCE })}</p>
          {seances.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("aucuneSeance")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-space-border">
              {seances.map((s) => (
                <li key={s.id} className="py-3">
                  <p className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-semibold text-ink-primary">{formaterDate(langue, s.date)}</span>
                    <span className="text-sm text-ink-secondary">{nomLocalise(langue, s.matiere)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm text-ink-primary" dir="auto">{s.contenu}</p>
                  {s.travaux.map((x) => (
                    <p key={x.id} className="mt-2 rounded-lg border border-space-border bg-space-surface2/60 p-2 text-sm text-ink-secondary">
                      <span className="font-semibold text-ink-primary">
                        {t("travail")} · {t("pourLeDate", { date: formaterDate(langue, x.pourLe) })}
                      </span>
                      <span className="mt-1 block whitespace-pre-line" dir="auto">{x.description}</span>
                      <ExerciceJoint travail={x} />
                    </p>
                  ))}
                  {/* Pièces jointes : documents du cours, énoncé du travail à faire. */}
                  <div className="mt-2 flex flex-col gap-2">
                    <ListeFichiers
                      fichiers={s.fichiers}
                      adresse={adressePieceJointe}
                      action={(f) => (
                        <FormulaireAction action={supprimerPieceJointeAction} confirmation={tf("supprimerConfirmer", { nom: f.nom })}>
                          <input type="hidden" name="id" value={f.id} />
                          <button type="submit" className="btn-danger">{tf("supprimer")}</button>
                        </FormulaireAction>
                      )}
                    />
                    {!acces.isDemo && (s.fichiers.length >= FICHIERS_MAX_SEANCE ? <p className="text-xs text-ink-muted">{tf("plein", { n: FICHIERS_MAX_SEANCE })}</p> : <EnvoiFichier seanceId={s.id} />)}
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-neon-cyan">{t("enseignant.modifier")}</summary>
                    <div className="mt-3 flex flex-col gap-3">
                      <FormulaireAction action={enregistrerSeanceAction} className="grid gap-3 sm:grid-cols-2">
                        <input type="hidden" name="id" value={s.id} />
                        <Champs seance={s} />
                        <div className="flex items-end">
                          <button type="submit" className="btn-secondary">{t("enseignant.enregistrer")}</button>
                        </div>
                      </FormulaireAction>
                      <FormulaireAction
                        action={supprimerSeanceAction}
                        confirmation={t("enseignant.confirmerSuppression", { date: formaterDate(langue, s.date) })}
                      >
                        <input type="hidden" name="id" value={s.id} />
                        <button type="submit" className="btn-danger">{t("enseignant.supprimer")}</button>
                      </FormulaireAction>
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </section>
      </fieldset>
    </div>
  );
}
