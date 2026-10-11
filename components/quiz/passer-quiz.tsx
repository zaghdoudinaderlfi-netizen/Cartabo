"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/toast";
import type { Correction } from "@/lib/quiz";
import type { ErreurQuiz } from "@/lib/quiz-regles";

type Question = { id: string; enonce: string; choix: string[] };

/**
 * Passage d'un quiz par l'élève. Les questions arrivent sans leurs réponses :
 * le serveur corrige quand l'élève rend le quiz, et renvoie la correction
 * (route /api/quiz/…, et non une Server Action : celles-ci sont fermées aux
 * comptes de démonstration, qui peuvent ainsi s'essayer au quiz sans rien écrire).
 */
export function PasserQuiz({ quizId, questions, restants, dejaPasse }: { quizId: string; questions: Question[]; /** Passages encore possibles. */ restants: number; /** L'élève a déjà rendu ce quiz : ses cartes de révision sont ouvertes. */ dejaPasse: boolean }) {
  const t = useTranslations("quiz.passer");
  const te = useTranslations("quiz.erreurs");
  const { addToast } = useToast();
  const router = useRouter();
  const [reponses, setReponses] = useState<Record<string, number>>({});
  const [correction, setCorrection] = useState<Correction | null>(null);
  const [reste, setReste] = useState(restants);
  const [cartes, setCartes] = useState(dejaPasse);
  const [envoi, demarrer] = useTransition();
  const haut = useRef<HTMLDivElement>(null);
  const repondues = questions.filter((q) => reponses[q.id] !== undefined).length;
  const lienCartes = `/eleve/quiz/${quizId}/cartes`;

  function rendre() {
    const manquantes = questions.length - repondues;
    if (manquantes > 0 && !window.confirm(t("rendreIncomplet", { n: manquantes }))) return;
    demarrer(async () => {
      const reponse = await fetch(`/api/quiz/${encodeURIComponent(quizId)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reponses }) }).catch(() => null);
      const resultat: (Correction & { ok: true }) | { erreur?: ErreurQuiz } | null = reponse ? await reponse.json().catch(() => null) : null;
      if (!reponse?.ok || !resultat || !("ok" in resultat)) {
        addToast({ type: "error", message: resultat && "erreur" in resultat && resultat.erreur ? te(resultat.erreur) : t("echec") });
        return;
      }
      setCorrection(resultat);
      if (resultat.enregistre) {
        setReste((n) => Math.max(0, n - 1));
        setCartes(true);
        // Le meilleur score affiché par la page vient du serveur.
        router.refresh();
      }
      haut.current?.scrollIntoView({ block: "start" });
    });
  }

  function recommencer() {
    setReponses({});
    setCorrection(null);
    haut.current?.scrollIntoView({ block: "start" });
  }

  if (correction) {
    return (
      <div ref={haut} className="flex scroll-mt-24 flex-col gap-4">
        <section role="status" className="card flex flex-col gap-2 p-5">
          <p className="eyebrow">{t("resultat")}</p>
          <p className="font-heading text-3xl font-bold text-ink-primary" dir="ltr">{correction.score} / {correction.total}</p>
          <p className="text-sm text-ink-secondary">{t(correction.enregistre ? "enregistre" : "nonEnregistre")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {reste > 0 && <button type="button" onClick={recommencer} className="btn-primary">{t("recommencer")}</button>}
            {cartes && <Link href={lienCartes} className="btn-secondary">{t("cartes")}</Link>}
            <Link href="/eleve/quiz" className="btn-secondary">{t("retour")}</Link>
          </div>
        </section>

        {correction.questions.map((q, rang) => (
          <section key={q.id} className="card flex flex-col gap-3 p-5">
            <div className="flex items-start gap-3">
              <p className="min-w-0 flex-1 whitespace-pre-wrap font-bold text-ink-primary" dir="auto">
                <span>{rang + 1}. </span>
                {q.enonce}
              </p>
              <span className={`shrink-0 ${q.juste ? "badge-succes" : "badge-erreur"}`}>{t(q.juste ? "juste" : q.choisi === null ? "sansReponse" : "faux")}</span>
            </div>
            <ul className="flex flex-col gap-1 text-sm">
              {q.choix.map((choix, i) => {
                const bonne = i === q.bonneReponse;
                const choisie = i === q.choisi;
                return (
                  <li
                    key={i}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${bonne ? "border-succes/50 bg-succes-fond font-bold text-ink-primary" : choisie ? "border-erreur/50 bg-erreur-fond text-ink-primary" : "border-space-border text-ink-secondary"}`}
                  >
                    <span className="min-w-0 flex-1" dir="auto">{choix}</span>
                    {choisie && <span className="shrink-0 text-xs">{t("taReponse")}</span>}
                    {bonne ? <Icon name="valider" className="h-4 w-4 shrink-0 text-succes-texte" aria-label={t("bonneReponse")} /> : choisie ? <Icon name="fermer" className="h-4 w-4 shrink-0 text-erreur-texte" aria-hidden /> : null}
                  </li>
                );
              })}
            </ul>
            {q.explication && <p className="whitespace-pre-wrap text-sm text-ink-secondary" dir="auto">{q.explication}</p>}
          </section>
        ))}
      </div>
    );
  }

  if (reste === 0) {
    return (
      <section className="card flex flex-col gap-3 p-5">
        <p className="text-sm text-ink-secondary">{t("epuise")}</p>
        <div className="flex flex-wrap gap-2">
          <Link href={lienCartes} className="btn-primary">{t("cartes")}</Link>
          <Link href="/eleve/quiz" className="btn-secondary">{t("retour")}</Link>
        </div>
      </section>
    );
  }

  return (
    <div ref={haut} className="flex scroll-mt-24 flex-col gap-4">
      <fieldset disabled={envoi} className="contents">
        {questions.map((q, rang) => (
          <div key={q.id} role="radiogroup" aria-labelledby={`enonce-${q.id}`} className="card flex flex-col gap-3 p-5">
            <p id={`enonce-${q.id}`} className="whitespace-pre-wrap font-bold text-ink-primary" dir="auto">
              <span>{rang + 1}. </span>
              {q.enonce}
            </p>
            <div className="flex flex-col gap-2">
              {q.choix.map((choix, i) => (
                <label
                  key={i}
                  className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm text-ink-primary transition-colors ${reponses[q.id] === i ? "border-vert bg-sauge/50 font-bold" : "border-space-border hover:bg-sauge/30"}`}
                >
                  <input type="radio" name={`question-${q.id}`} checked={reponses[q.id] === i} onChange={() => setReponses((r) => ({ ...r, [q.id]: i }))} className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1" dir="auto">{choix}</span>
                </label>
              ))}
            </div>
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={rendre} className="btn-primary">{t(envoi ? "envoi" : "rendre")}</button>
          <p className="text-sm text-ink-secondary" role="status">{t("avancement", { n: repondues, total: questions.length })}</p>
        </div>
      </fieldset>
    </div>
  );
}
