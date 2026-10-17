"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpenCheck, ClipboardList, X } from "lucide-react";
import { donnerCoursAction } from "@/app/(espace)/enseignant/studio/devoirs-actions";
import { CORRECTIONS } from "@/lib/studio/types";
import { useToast } from "@/components/ui/toast";

/** Date et heure locales pour un champ datetime-local (« 2026-10-17T08:00 »). */
function versChamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * « Donner à une classe » : la dernière version publiée du cours part vers les
 * classes choisies, comme travail à faire (à rendre, avec date limite et
 * minutage facultatifs) ou comme cours à consulter. On choisit aussi quand
 * l'élève voit la correction.
 */
export function DonnerCours({ coursId, classes, onFermer }: { coursId: string; classes: { id: string; nom: string }[]; onFermer: () => void }) {
  const t = useTranslations("studio.donner");
  const { addToast } = useToast();
  const [classeIds, setClasseIds] = useState<string[]>(classes.length === 1 ? [classes[0].id] : []);
  const [mode, setMode] = useState<"devoir" | "lecture">("devoir");
  const [ouvertLe, setOuvertLe] = useState(() => versChamp(new Date()));
  const [dateLimite, setDateLimite] = useState(() => versChamp(new Date(Date.now() + 7 * 864e5)));
  const [sansLimite, setSansLimite] = useState(false);
  const [minute, setMinute] = useState(false);
  const [duree, setDuree] = useState(45);
  const [correction, setCorrection] = useState<(typeof CORRECTIONS)[number]>("apres_correction");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const premier = useRef<HTMLInputElement>(null);

  useEffect(() => {
    premier.current?.focus();
    const echap = (e: KeyboardEvent) => e.key === "Escape" && onFermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [onFermer]);

  async function envoyer() {
    setErreur(null);
    if (classeIds.length === 0) return setErreur(t("erreurs.classe"));
    const limite = mode === "devoir" && !sansLimite ? new Date(dateLimite) : null;
    if (limite && limite <= new Date(ouvertLe)) return setErreur(t("erreurs.dateLimite"));
    setEnvoi(true);
    try {
      const resultat = await donnerCoursAction({
        coursId,
        classeIds,
        mode,
        correction,
        ouvertLe: new Date(ouvertLe).toISOString(),
        dateLimite: limite ? limite.toISOString() : null,
        dureeMinutes: mode === "devoir" && minute ? duree : null,
      });
      if (resultat.ok) {
        addToast({ type: "success", message: t("succes", { n: resultat.nombre }) });
        onFermer();
      } else setErreur(t(`erreurs.${resultat.erreur}`));
    } catch {
      setErreur(t("erreurs.reseau"));
    } finally {
      setEnvoi(false);
    }
  }

  const choix = (actif: boolean) => `flex min-h-14 flex-1 items-center gap-3 rounded-xl border-2 p-3 text-start ${actif ? "border-vert bg-sauge/50" : "border-space-border hover:border-vert/50"}`;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-encre/40 sm:items-center" onClick={onFermer}>
      <div role="dialog" aria-modal="true" aria-labelledby="titre-donner" onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-space-surface shadow-flottante sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-space-border px-5 py-3">
          <h2 id="titre-donner" className="font-heading text-xl font-extrabold text-ink-primary">{t("titre")}</h2>
          <button type="button" onClick={onFermer} aria-label={t("fermer")} className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-sauge"><X className="h-5 w-5" aria-hidden /></button>
        </div>
        <div className="flex flex-col gap-5 overflow-y-auto p-5">
          <fieldset className="flex flex-col gap-2">
            <legend className="field-label mb-1">{t("classes")}</legend>
            {classes.length === 0 ? (
              <p className="text-sm text-ink-secondary">{t("aucuneClasse")}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {classes.map((c, i) => (
                  <label key={c.id} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 ${classeIds.includes(c.id) ? "border-vert bg-sauge/50" : "border-space-border"}`}>
                    <input ref={i === 0 ? premier : undefined} type="checkbox" checked={classeIds.includes(c.id)} onChange={(e) => setClasseIds(e.target.checked ? [...classeIds, c.id] : classeIds.filter((x) => x !== c.id))} className="h-5 w-5 accent-[rgb(var(--vert))]" />
                    <span className="text-sm font-semibold text-ink-primary" dir="auto">{c.nom}</span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="field-label mb-1">{t("forme")}</legend>
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className={choix(mode === "devoir")}>
                <input type="radio" name="mode" checked={mode === "devoir"} onChange={() => setMode("devoir")} className="sr-only" />
                <ClipboardList className="h-6 w-6 shrink-0 text-vert" aria-hidden />
                <span><span className="block font-bold text-ink-primary">{t("modes.devoir")}</span><span className="block text-xs text-ink-secondary">{t("modes.devoirAide")}</span></span>
              </label>
              <label className={choix(mode === "lecture")}>
                <input type="radio" name="mode" checked={mode === "lecture"} onChange={() => setMode("lecture")} className="sr-only" />
                <BookOpenCheck className="h-6 w-6 shrink-0 text-vert" aria-hidden />
                <span><span className="block font-bold text-ink-primary">{t("modes.lecture")}</span><span className="block text-xs text-ink-secondary">{t("modes.lectureAide")}</span></span>
              </label>
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("ouvertLe")}</span>
              <input type="datetime-local" value={ouvertLe} onChange={(e) => setOuvertLe(e.target.value)} className="input" required />
            </label>
            {mode === "devoir" && (
              <div className="flex flex-col gap-1">
                <label className="flex flex-col gap-1">
                  <span className="field-label">{t("dateLimite")}</span>
                  <input type="datetime-local" value={dateLimite} disabled={sansLimite} onChange={(e) => setDateLimite(e.target.value)} className="input disabled:opacity-50" />
                </label>
                <label className="flex min-h-11 items-center gap-2 text-sm text-ink-secondary">
                  <input type="checkbox" checked={sansLimite} onChange={(e) => setSansLimite(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--vert))]" />
                  {t("sansLimite")}
                </label>
              </div>
            )}
          </div>

          {mode === "devoir" && (
            <>
              <div className="flex flex-col gap-1">
                <label className="flex min-h-11 items-center gap-2 text-sm font-semibold text-ink-primary">
                  <input type="checkbox" checked={minute} onChange={(e) => setMinute(e.target.checked)} className="h-5 w-5 accent-[rgb(var(--vert))]" />
                  {t("minute")}
                </label>
                {minute && (
                  <label className="flex items-center gap-2 ps-7 text-sm text-ink-secondary">
                    <input type="number" min={1} max={600} value={duree} onChange={(e) => setDuree(Math.max(1, Math.min(600, Math.round(Number(e.target.value) || 1))))} className="input w-24" aria-label={t("duree")} />
                    {t("minutes")}
                  </label>
                )}
                {minute && <p className="ps-7 text-xs text-ink-muted">{t("tiersTemps")}</p>}
              </div>
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("correction")}</span>
                <select value={correction} onChange={(e) => setCorrection(e.target.value as (typeof CORRECTIONS)[number])} className="input">
                  {CORRECTIONS.map((c) => <option key={c} value={c}>{t(`corrections.${c}`)}</option>)}
                </select>
              </label>
            </>
          )}
          {erreur && <p role="alert" className="rounded-xl bg-erreur-fond p-3 text-sm text-erreur-texte">{erreur}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-space-border px-5 py-3">
          <Link href={`/enseignant/studio/devoirs?cours=${coursId}`} className="link-muted text-sm">{t("voirDevoirs")}</Link>
          <div className="flex gap-2">
            <button type="button" onClick={onFermer} className="btn-ghost min-h-11">{t("plusTard")}</button>
            <button type="button" onClick={envoyer} disabled={envoi || classes.length === 0} className="btn-primary min-h-11">{t("donner")}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
