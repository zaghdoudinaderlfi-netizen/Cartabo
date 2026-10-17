"use client";

import { useTranslations } from "next-intl";
import type { ViewerProps } from "../types";
import { BarreVerification } from "../commun";
import { grade, trouJuste } from "./grade";
import { decouper, type PropsTrous, type ReponseTrous } from "./schema";

export function Viewer({ props, blocId, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsTrous, ReponseTrous>) {
  const t = useTranslations("studio.blocs.trous");
  const segments = decouper(props.texte);
  const saisies = reponse?.trous ?? [];
  const nombre = segments.filter((s) => s.sorte === "trou").length;
  const actif = !!onReponse && !corrige;
  const note = corrige ? grade(props, reponse ?? { trous: [] }) : null;

  const saisir = (numero: number, valeur: string) => {
    const suivantes = Array.from({ length: nombre }, (_, i) => saisies[i] ?? "");
    suivantes[numero] = valeur;
    onReponse?.({ trous: suivantes });
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      <p className="whitespace-pre-wrap text-base leading-[2.6] text-ink-primary" dir="auto">
        {segments.map((s, i) => {
          if (s.sorte === "texte") return <span key={i}>{s.texte}</span>;
          const valeur = saisies[s.numero] ?? "";
          const juste = corrige ? trouJuste(props, s.reponses, valeur) : null;
          const largeur = Math.min(Math.max(...s.reponses.map((r) => r.length), valeur.length, 4) + 2, 30);
          return (
            <span key={i} className="inline-flex flex-col align-middle">
              <input
                id={`${blocId}-trou-${s.numero}`}
                value={valeur}
                maxLength={200}
                disabled={!actif}
                onChange={(e) => saisir(s.numero, e.target.value)}
                aria-label={t("trouN", { n: s.numero + 1 })}
                style={{ width: `${largeur}ch` }}
                className={`mx-1 min-h-10 rounded-lg border-2 bg-space-surface px-2 text-center ${juste === true ? "border-succes-texte bg-succes-fond" : juste === false ? "border-erreur-texte bg-erreur-fond" : "border-dashed border-vert/50"}`}
                dir="auto"
                autoComplete="off"
                spellCheck={false}
              />
              {juste === false && <span className="text-center text-xs font-semibold leading-tight text-succes-texte">{s.reponses[0]}</span>}
            </span>
          );
        })}
      </p>
      {note && <p className="text-sm font-semibold text-ink-secondary">{t("score", { points: note.points, sur: note.sur })}</p>}
      <BarreVerification corrige={corrige} juste={note ? note.points === note.sur : null} onVerifier={onVerifier} onRecommencer={onRecommencer} desactive={!saisies.some((s) => s?.trim())} />
    </div>
  );
}
