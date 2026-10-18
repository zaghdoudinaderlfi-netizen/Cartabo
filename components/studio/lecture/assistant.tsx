"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { Loader2, MessageCircleQuestion, Send, X } from "lucide-react";
import { assistantAction } from "@/app/(espace)/eleve/devoirs/actions";
import { texteALire } from "@/lib/studio/voix";
import type { Reponses } from "@/lib/studio/devoirs-regles";

// Tailles envoyées au tuteur (lib/cours-html/tuteur.ts les recoupe aussi).
const ENONCE_MAX = 4000;
const TRAVAIL_MAX = 6000;
const QUESTION_MAX = 500;

type Echange = { question: string; reponse: string | null; erreur: string | null };

/** Le texte d'une réponse de l'élève (chaînes trouvées dans la réponse du bloc). */
function texteDeLaReponse(r: unknown): string {
  const morceaux: string[] = [];
  const parcours = (v: unknown) => {
    if (typeof v === "string") morceaux.push(v);
    else if (Array.isArray(v)) v.forEach(parcours);
    else if (v && typeof v === "object") Object.values(v).forEach(parcours);
  };
  parcours(r);
  return morceaux.join(" | ").slice(0, TRAVAIL_MAX);
}

/**
 * Assistant du lecteur : le tuteur IA (un indice, jamais la solution) sur la
 * question où l'élève a cliqué en dernier, ou sur tout le cours. Bouton dans
 * la barre du haut ; panneau en bas sur téléphone, sur le côté sur ordinateur.
 */
export function AssistantDevoir({ devoirId, langue, article, reponses }: {
  devoirId: string;
  langue: "fr" | "ar";
  article: RefObject<HTMLElement | null>;
  reponses: Reponses;
}) {
  const t = useTranslations("studio.lecteur.assistant");
  const [ouvert, setOuvert] = useState(false);
  const [bloc, setBloc] = useState<{ id: string; apercu: string } | null>(null);
  const [question, setQuestion] = useState("");
  const [echanges, setEchanges] = useState<Echange[]>([]);
  const [restantes, setRestantes] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const champ = useRef<HTMLTextAreaElement>(null);

  // La question en cours : le dernier bloc touché par l'élève.
  useEffect(() => {
    const racine = article.current;
    if (!racine) return;
    const suivre = (e: Event) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-bloc]");
      const id = el?.dataset.bloc;
      if (!el || !id) return;
      const texte = texteALire(el);
      if (texte) setBloc({ id, apercu: texte.length > 90 ? `${texte.slice(0, 90)}…` : texte });
    };
    racine.addEventListener("focusin", suivre);
    racine.addEventListener("pointerdown", suivre);
    return () => {
      racine.removeEventListener("focusin", suivre);
      racine.removeEventListener("pointerdown", suivre);
    };
  }, [article]);

  const ouvrir = () => {
    setOuvert(true);
    if (restantes === null) void assistantAction({ devoirId, blocId: null, langue, demande: null }).then((r) => setRestantes(r.corps.restantes ?? null)).catch(() => undefined);
    window.setTimeout(() => champ.current?.focus(), 50);
  };

  const demander = async () => {
    const q = question.trim();
    if (!q || envoi) return;
    const racine = article.current;
    const el = bloc && racine ? racine.querySelector<HTMLElement>(`[data-bloc="${CSS.escape(bloc.id)}"]`) : null;
    const enonce = (el ? texteALire(el) : racine ? texteALire(racine) : "").slice(0, ENONCE_MAX);
    const code = bloc ? texteDeLaReponse(reponses[bloc.id]) : "";
    setEnvoi(true);
    setQuestion("");
    const r = await assistantAction({ devoirId, blocId: el ? bloc!.id : null, langue, demande: { question: q, enonce, code } }).catch(() => null);
    setEnvoi(false);
    if (r?.corps.restantes !== undefined) setRestantes(r.corps.restantes);
    const erreur = !r ? "indisponible" : r.corps.reponse ? null : (r.corps.erreur ?? "indisponible");
    setEchanges((e) => [...e, { question: q, reponse: r?.corps.reponse ?? null, erreur: erreur ? t(`erreurs.${erreur}`) : null }]);
  };

  return (
    <>
      <button type="button" onClick={() => (ouvert ? setOuvert(false) : ouvrir())} aria-expanded={ouvert} aria-label={t("bouton")} className={`flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-bold ${ouvert ? "bg-sauge text-vert" : "text-ink-secondary hover:bg-sauge hover:text-vert"}`}>
        <MessageCircleQuestion className="h-5 w-5 text-vert" aria-hidden />
        <span className="hidden lg:inline">{t("bouton")}</span>
      </button>
      {ouvert && (
        <section role="dialog" aria-label={t("titre")} className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[80vh] flex-col rounded-t-2xl border border-space-border bg-space-surface shadow-flottante sm:inset-x-auto sm:bottom-0 sm:end-0 sm:top-14 sm:max-h-none sm:w-96 sm:rounded-none sm:border-y-0 sm:border-e-0" dir={langue === "ar" ? "rtl" : "ltr"} lang={langue}>
          <header className="flex items-center gap-2 border-b border-space-border p-3">
            <MessageCircleQuestion className="h-5 w-5 text-vert" aria-hidden />
            <h2 className="flex-1 font-heading text-base font-extrabold text-ink-primary">{t("titre")}</h2>
            <button type="button" onClick={() => setOuvert(false)} aria-label={t("fermer")} className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary hover:bg-sauge hover:text-vert">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </header>
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
            <p className="text-sm text-ink-secondary">{t("aide")}</p>
            <p className="rounded-xl bg-space-surface2 px-3 py-2 text-xs text-ink-secondary">
              <span className="font-bold">{t("apropos")}</span> <span dir="auto">{bloc ? bloc.apercu : t("toutLeCours")}</span>
            </p>
            <div aria-live="polite" className="flex flex-col gap-3">
              {echanges.map((e, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <p className="self-end rounded-2xl rounded-ee-sm bg-vert px-3 py-2 text-sm text-craie" dir="auto">{e.question}</p>
                  {e.reponse && <p className="whitespace-pre-line rounded-2xl rounded-es-sm bg-sauge px-3 py-2 text-sm text-ink-primary" dir="auto">{e.reponse}</p>}
                  {e.erreur && <p role="alert" className="rounded-xl bg-attention-fond px-3 py-2 text-sm text-attention-texte">{e.erreur}</p>}
                </div>
              ))}
              {envoi && <p className="flex items-center gap-2 text-sm text-ink-muted"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />{t("enCours")}</p>}
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void demander(); }} className="flex flex-col gap-2 border-t border-space-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <label htmlFor="assistant-question" className="sr-only">{t("question")}</label>
            <textarea id="assistant-question" ref={champ} value={question} maxLength={QUESTION_MAX} rows={2} onChange={(e) => setQuestion(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void demander(); } }} placeholder={t("placeholder")} className="input min-h-11 resize-none" dir="auto" />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">{restantes !== null ? t("restantes", { n: restantes }) : ""}</span>
              <button type="submit" disabled={envoi || !question.trim() || restantes === 0} className="btn-primary min-h-11">
                <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                {t("demander")}
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
