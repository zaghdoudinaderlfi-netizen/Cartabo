import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { formaterDate, isoler, nomLocalise } from "@/i18n/config";
import { listerClassesDuSuivi } from "@/lib/absences";
import { calculerBulletinsDeLaClasse, lireReglages, listerPeriodes } from "@/lib/bulletins";
import { LONGUEUR_MAX_NOM } from "@/lib/bulletins-regles";
import { formaterNote } from "@/lib/notes-regles";
import { nomCompletLocalise } from "@/lib/utilisateurs";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import {
  creerMentionAction,
  creerTypeAction,
  definirClotureAction,
  definirRangAction,
  modifierTypeAction,
  supprimerMentionAction,
  supprimerTypeAction,
} from "../bulletins-actions";

export default async function BulletinsDirectionPage({ searchParams }: { searchParams: Promise<{ classe?: string; periode?: string }> }) {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);

  const [t, langue, reglages, periodes, classes, demande] = await Promise.all([
    getTranslations("bulletins"),
    getLocale(),
    lireReglages(etablissementId),
    listerPeriodes(etablissementId),
    listerClassesDuSuivi(etablissementId),
    searchParams,
  ]);

  // Classe et trimestre viennent de l'adresse : on ne retient que ceux de cet établissement.
  const classe = classes.find((c) => c.id === demande.classe) ?? classes[0];
  const periode = periodes.find((p) => p.id === demande.periode) ?? periodes[0];
  const calcul = classe && periode ? await calculerBulletinsDeLaClasse(etablissementId, classe.id, periode.id) : null;
  const lien = (classeId: string, periodeId: string) => `/direction/bulletins?classe=${classeId}&periode=${periodeId}`;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("direction.intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-1">{t("reglages.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("reglages.explication")}</p>

          <h3 className="eyebrow mb-2">{t("reglages.types")}</h3>
          {reglages.types.length === 0 ? (
            <p className="mb-3 text-sm text-ink-muted">{t("reglages.aucunType")}</p>
          ) : (
            <ul className="mb-3 flex flex-col divide-y divide-space-border">
              {reglages.types.map((x) => (
                <li key={x.id} className="flex flex-wrap items-end gap-2 py-2">
                  <FormulaireAction action={modifierTypeAction} className="flex min-w-0 flex-1 flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={x.id} />
                    <input name="nom" required maxLength={LONGUEUR_MAX_NOM} defaultValue={x.nom} aria-label={t("reglages.nom")} className="input min-w-0 flex-1 basis-32" dir="auto" />
                    <input name="nomAr" maxLength={LONGUEUR_MAX_NOM} defaultValue={x.nomAr ?? ""} aria-label={t("reglages.nomAr")} className="input min-w-0 flex-1 basis-32" dir="rtl" lang="ar" />
                    <input name="poids" required inputMode="decimal" defaultValue={formaterNote(x.poids)} aria-label={t("reglages.poids")} className="input w-16 text-center" dir="ltr" />
                    <button type="submit" className="btn-secondary">{t("reglages.enregistrer")}</button>
                  </FormulaireAction>
                  <FormulaireAction action={supprimerTypeAction} confirmation={t("reglages.confirmerType", { nom: x.nom })}>
                    <input type="hidden" name="id" value={x.id} />
                    <button type="submit" className="btn-danger">{t("reglages.supprimer")}</button>
                  </FormulaireAction>
                  <p className="basis-full text-xs text-ink-muted">{t("reglages.utilise", { n: x._count.evaluations })}</p>
                </li>
              ))}
            </ul>
          )}
          <FormulaireAction action={creerTypeAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_5rem_auto] sm:items-end">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("reglages.nom")}</span>
              <input name="nom" required maxLength={LONGUEUR_MAX_NOM} placeholder={t("reglages.nomExemple")} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("reglages.nomAr")}</span>
              <input name="nomAr" maxLength={LONGUEUR_MAX_NOM} className="input" dir="rtl" lang="ar" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("reglages.poids")}</span>
              <input name="poids" required inputMode="decimal" defaultValue="1" className="input text-center" dir="ltr" />
            </label>
            <button type="submit" className="btn-primary">{t("reglages.ajouterType")}</button>
          </FormulaireAction>

          <h3 className="eyebrow mb-2 mt-6">{t("reglages.mentions")}</h3>
          {reglages.mentions.length === 0 ? (
            <p className="mb-3 text-sm text-ink-muted">{t("reglages.aucuneMention")}</p>
          ) : (
            <ul className="mb-3 flex flex-col divide-y divide-space-border">
              {reglages.mentions.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 text-sm text-ink-primary">
                    <strong>{nomLocalise(langue, m)}</strong> · {t("reglages.aPartirDe", { seuil: formaterNote(m.seuil) })}
                  </span>
                  <FormulaireAction action={supprimerMentionAction}>
                    <input type="hidden" name="id" value={m.id} />
                    <button type="submit" className="btn-danger">{t("reglages.supprimer")}</button>
                  </FormulaireAction>
                </li>
              ))}
            </ul>
          )}
          <FormulaireAction action={creerMentionAction} className="grid gap-3 sm:grid-cols-[1fr_1fr_8rem_auto] sm:items-end">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("reglages.nom")}</span>
              <input name="nom" required maxLength={LONGUEUR_MAX_NOM} placeholder={t("reglages.mentionExemple")} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("reglages.nomAr")}</span>
              <input name="nomAr" maxLength={LONGUEUR_MAX_NOM} className="input" dir="rtl" lang="ar" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("reglages.seuil")}</span>
              <input name="seuil" required inputMode="decimal" className="input text-center" dir="ltr" />
            </label>
            <button type="submit" className="btn-primary">{t("reglages.ajouterMention")}</button>
          </FormulaireAction>

          <h3 className="eyebrow mb-2 mt-6">{t("reglages.rang")}</h3>
          <FormulaireAction action={definirRangAction} className="flex flex-wrap items-center gap-3">
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm text-ink-primary">
              <input type="checkbox" name="avecRang" defaultChecked={reglages.avecRang} />
              {t("reglages.rangAide")}
            </label>
            <button type="submit" className="btn-secondary">{t("reglages.enregistrer")}</button>
          </FormulaireAction>
        </section>

        <section className="card animate-fade-in-up p-6 [animation-delay:60ms]">
          <h2 className="section-title mb-1">{t("trimestres.titre")}</h2>
          <p className="mb-4 text-sm text-ink-secondary">{t("trimestres.aide")}</p>
          {periodes.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("trimestres.aucun")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-space-border">
              {periodes.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink-primary">{nomLocalise(langue, p)}</p>
                    <p className="text-xs text-ink-muted">
                      {formaterDate(langue, p.dateDebut)} – {formaterDate(langue, p.dateFin)} · {t(p.cloturee ? "trimestres.cloture" : "trimestres.ouvert")}
                    </p>
                  </div>
                  <FormulaireAction
                    action={definirClotureAction}
                    confirmation={p.cloturee ? undefined : t("trimestres.confirmerCloture", { nom: nomLocalise(langue, p) })}
                  >
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="cloturee" value={p.cloturee ? "0" : "1"} />
                    <button type="submit" className={p.cloturee ? "btn-secondary" : "btn-primary"}>
                      {t(p.cloturee ? "trimestres.rouvrir" : "trimestres.cloturer")}
                    </button>
                  </FormulaireAction>
                </li>
              ))}
            </ul>
          )}
        </section>
      </fieldset>

      <section className="card animate-fade-in-up p-6 [animation-delay:120ms]">
        <h2 className="section-title mb-4">{t("classe.titre")}</h2>
        {!classe || !periode || !calcul ? (
          <p className="text-sm text-ink-muted">{t(periodes.length === 0 ? "trimestres.aucun" : "classe.aucuneClasse")}</p>
        ) : (
          <>
            <nav className="mb-2 flex flex-wrap gap-2" aria-label={t("classe.classes")}>
              {classes.map((c) => (
                <Link key={c.id} href={lien(c.id, periode.id)} aria-current={c.id === classe.id ? "page" : undefined} className={c.id === classe.id ? "btn-primary" : "btn-secondary"}>
                  {isoler(c.nom)}
                </Link>
              ))}
            </nav>
            <nav className="mb-4 flex flex-wrap gap-2" aria-label={t("trimestres.titre")}>
              {periodes.map((p) => (
                <Link key={p.id} href={lien(classe.id, p.id)} aria-current={p.id === periode.id ? "page" : undefined} className={p.id === periode.id ? "btn-primary" : "btn-secondary"}>
                  {nomLocalise(langue, p)}
                </Link>
              ))}
            </nav>
            {calcul.bulletins.length === 0 ? (
              <p className="text-sm text-ink-muted">{t("classe.aucunEleve")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-ink-primary">
                  <thead>
                    <tr className="border-b border-space-border text-xs text-ink-secondary">
                      <th className="py-2 pe-3 text-start font-medium">{t("classe.eleve")}</th>
                      <th className="py-2 pe-3 text-end font-medium">{t("classe.moyenne")}</th>
                      {calcul.avecRang && <th className="py-2 pe-3 text-end font-medium">{t("classe.rang")}</th>}
                      <th className="py-2 pe-3 text-start font-medium">{t("classe.mention")}</th>
                      <th className="py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {calcul.bulletins.map((b) => (
                      <tr key={b.eleve.id} className="border-b border-space-border/60">
                        <td className="py-2 pe-3">{nomCompletLocalise(langue, b.eleve)}</td>
                        <td className="py-2 pe-3 text-end font-semibold" dir="ltr">{b.moyenne === null ? t("classe.sansNote") : formaterNote(b.moyenne)}</td>
                        {calcul.avecRang && <td className="py-2 pe-3 text-end" dir="ltr">{b.rang ?? t("classe.sansNote")}</td>}
                        <td className="py-2 pe-3">{b.mention ? nomLocalise(langue, b.mention) : ""}</td>
                        <td className="py-2 text-end">
                          <Link href={`/direction/bulletins/${b.eleve.id}?periode=${periode.id}`} className="link-muted underline">
                            {t("classe.voir")}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
