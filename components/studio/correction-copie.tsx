"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bot, Send } from "lucide-react";
import { corrigerCopieAction } from "@/app/(espace)/enseignant/studio/devoirs-actions";
import type { NoteBloc } from "@/lib/studio/devoirs-regles";
import type { ContenuCours } from "@/lib/studio/types";
import { useToast } from "@/components/ui/toast";
import { ContenuLecture } from "./lecture/contenu";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ""));

/**
 * Correction d'une copie : le cours avec les réponses de l'élève, corrigé
 * (bonnes réponses visibles) et les points de la correction automatique sous
 * chaque bloc ; puis la note (préremplie, modifiable), le commentaire, et
 * « Rendre à l'élève ».
 */
export function CorrectionCopie({ copieId, devoirId, langue, contenu, reponses, medias, fichiers, auto, statut, note, noteMax, commentaire, corrigeable }: {
  /** Devoir de la copie : sert les pages de la bibliothèque. */
  devoirId: string;
  copieId: string;
  langue: "fr" | "ar";
  contenu: ContenuCours;
  reponses: Record<string, unknown>;
  medias: Record<string, string>;
  /** Adresses de lecture des fichiers déposés, par identifiant. */
  fichiers: Record<string, string>;
  auto: { points: number; sur: number; blocs: NoteBloc[] };
  statut: "EN_COURS" | "RENDUE" | "CORRIGEE";
  note: number | null;
  noteMax: number | null;
  commentaire: string;
  corrigeable: boolean;
}) {
  const t = useTranslations("studio.correction");
  const { addToast } = useToast();
  const router = useRouter();
  const [valeur, setValeur] = useState(note != null ? String(note) : auto.sur > 0 ? fmt(auto.points) : "");
  const [sur, setSur] = useState(noteMax != null ? String(noteMax) : auto.sur > 0 ? fmt(auto.sur) : "20");
  const [texte, setTexte] = useState(commentaire);
  const [envoi, setEnvoi] = useState(false);
  const parBloc = new Map(auto.blocs.map((b) => [b.blocId, b]));

  async function enregistrer(rendre: boolean) {
    const n = valeur.trim() === "" ? null : Number(valeur.replace(",", "."));
    const m = Number(sur.replace(",", "."));
    if ((n !== null && (!Number.isFinite(n) || n < 0)) || !Number.isFinite(m) || m < 1 || (n !== null && n > m)) return addToast({ type: "error", message: t("noteInvalide") });
    if (rendre && !window.confirm(t("confirmerRendre"))) return;
    setEnvoi(true);
    try {
      const r = await corrigerCopieAction({ copieId, note: n, noteMax: m, commentaire: texte, rendre });
      addToast({ type: r.ok ? "success" : "error", message: r.ok ? t(rendre ? "rendue" : "enregistree") : t(`erreurs.${r.erreur}`) });
      if (r.ok) router.refresh();
    } catch {
      addToast({ type: "error", message: t("erreurs.reseau") });
    } finally {
      setEnvoi(false);
    }
  }

  return (
    <>
      <article className="card flex flex-col gap-5 p-5 sm:p-6" dir={langue === "ar" ? "rtl" : "ltr"} lang={langue}>
          <ContenuLecture
            outils={{ adresseFichier: (id) => fichiers[id] ?? null }}
            contextePage={{ devoir: devoirId }}
            contenu={contenu}
            langue={langue}
            medias={medias}
            reponses={reponses}
            corrige
            apres={(b) => {
              const n = parBloc.get(b.id);
              if (!n) return null;
              return (
                <p className={`flex w-fit items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold ${n.points === null ? "bg-attention-fond text-attention-texte" : n.points === n.sur ? "bg-succes-fond text-succes-texte" : "bg-space-surface2 text-ink-secondary"}`}>
                  {n.points !== null && <Bot className="h-3.5 w-3.5" aria-hidden />}
                  {n.points === null ? t("aCorriger", { sur: fmt(n.sur) }) : t("points", { points: fmt(n.points), sur: fmt(n.sur) })}
                </p>
              );
            }}
          />
      </article>

      <section className="card flex flex-col gap-3 p-5" aria-labelledby="titre-correction">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="titre-correction" className="section-title">{t("titre")}</h2>
          <span className={statut === "CORRIGEE" ? "badge-succes" : statut === "RENDUE" ? "badge-info" : "badge-attention"}>{t(`statuts.${statut}`)}</span>
        </div>
        {auto.sur > 0 && <p className="text-xs text-ink-muted">{t("auto", { points: fmt(auto.points), sur: fmt(auto.sur) })}</p>}
        {!corrigeable ? (
          <p className="text-sm text-ink-secondary">{t("pasEncoreRendue")}</p>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("note")}</span>
                <input inputMode="decimal" value={valeur} onChange={(e) => setValeur(e.target.value)} className="input w-24" />
              </label>
              <span className="pb-3 text-ink-muted">/</span>
              <label className="flex flex-col gap-1">
                <span className="field-label">{t("sur")}</span>
                <input inputMode="decimal" value={sur} onChange={(e) => setSur(e.target.value)} className="input w-24" />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="field-label">{t("commentaire")}</span>
              <textarea value={texte} maxLength={4000} rows={3} onChange={(e) => setTexte(e.target.value)} className="input" dir="auto" />
            </label>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" disabled={envoi} onClick={() => enregistrer(false)} className="btn-secondary min-h-11">{t("enregistrer")}</button>
              <button type="button" disabled={envoi} onClick={() => enregistrer(true)} className="btn-primary min-h-11">
                <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                {t(statut === "CORRIGEE" ? "rendreDeNouveau" : "rendre")}
              </button>
            </div>
          </>
        )}
      </section>
    </>
  );
}
