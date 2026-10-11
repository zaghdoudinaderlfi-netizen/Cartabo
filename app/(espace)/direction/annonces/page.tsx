import { getFormatter, getTranslations } from "next-intl/server";
import { exigerRole, etablissementDe } from "@/lib/acces";
import { listerAnnoncesDeLEtablissement } from "@/lib/annonces";
import { CIBLES, LONGUEUR_MAX_TEXTE, LONGUEUR_MAX_TITRE } from "@/lib/annonces-regles";
import { PRIORITES } from "@/lib/notifications-regles";
import { prisma } from "@/lib/prisma";
import { FormulaireAction } from "@/components/structure/formulaire-action";
import { publierAnnonceAction, supprimerAnnonceAction } from "./actions";

const BADGE = { NORMALE: "badge", IMPORTANTE: "badge bg-attention-fond text-attention-texte", URGENTE: "badge bg-erreur-fond text-erreur-texte" } as const;

export default async function AnnoncesDirectionPage() {
  const acces = await exigerRole("DIRECTION");
  const etablissementId = etablissementDe(acces);
  const [t, format, annonces, classes] = await Promise.all([
    getTranslations("annonces"),
    getFormatter(),
    listerAnnoncesDeLEtablissement(etablissementId),
    prisma.classe.findMany({ where: { etablissementId, anneeScolaire: { courante: true } }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
  ]);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="animate-fade-in-up">
        <h1 className="page-title">{t("titre")}</h1>
        <p className="mt-1 text-sm text-ink-secondary">{t("intro")}</p>
      </div>

      <fieldset disabled={acces.isDemo} className="contents">
        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-4">{t("nouvelle")}</h2>
          <FormulaireAction action={publierAnnonceAction} className="grid gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1 sm:col-span-3">
              <span className="field-label">{t("champs.titre")}</span>
              <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-3">
              <span className="field-label">{t("champs.texte")}</span>
              <textarea name="texte" required rows={4} maxLength={LONGUEUR_MAX_TEXTE} className="input" dir="auto" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("champs.cible")}</span>
              <select name="cible" className="input" defaultValue="TOUS">
                {CIBLES.map((c) => <option key={c} value={c}>{t(`cibles.${c}`)}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("champs.classe")}</span>
              <select name="classeId" className="input" defaultValue="">
                <option value="">{t("toutesLesClasses")}</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("champs.priorite")}</span>
              <select name="priorite" className="input" defaultValue="NORMALE">
                {PRIORITES.map((p) => <option key={p} value={p}>{t(`priorites.${p}`)}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
              <button type="submit" className="btn-primary">{t("publier")}</button>
              <span className="text-xs text-ink-muted">{t("aide")}</span>
            </div>
          </FormulaireAction>
        </section>

        <section className="card animate-fade-in-up p-6">
          <h2 className="section-title mb-4">{t("publiees")}</h2>
          {annonces.length === 0 ? (
            <p className="text-sm text-ink-muted">{t("aucune")}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-space-border">
              {annonces.map((a) => (
                <li key={a.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold text-ink-primary">
                      <span dir="auto">{a.titre}</span>
                      {a.priorite !== "NORMALE" && <span className={BADGE[a.priorite]}>{t(`priorites.${a.priorite}`)}</span>}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm text-ink-secondary" dir="auto">{a.texte}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {t(`cibles.${a.cible as (typeof CIBLES)[number]}`)}
                      {a.classe ? ` · ${a.classe.nom}` : ""} · {format.dateTime(a.createdAt, { dateStyle: "medium", timeStyle: "short" })}
                    </p>
                  </div>
                  <FormulaireAction action={supprimerAnnonceAction} confirmation={t("confirmerSuppression")}>
                    <input type="hidden" name="id" value={a.id} />
                    <button type="submit" className="btn-ghost text-sm">{t("supprimer")}</button>
                  </FormulaireAction>
                </li>
              ))}
            </ul>
          )}
        </section>
      </fieldset>
    </div>
  );
}
