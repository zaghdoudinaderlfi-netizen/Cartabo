"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ViewerProps } from "../types";
import { BarreVerification } from "../commun";
import { grade } from "./grade";
import { ordreDeDepart, type PropsOrdre, type ReponseOrdre } from "./schema";

/** Remettre dans l'ordre : chaque élément monte ou descend par ses boutons ↑ ↓ (au doigt et au clavier). */
export function Viewer({ props, blocId, graine, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsOrdre, ReponseOrdre>) {
  const t = useTranslations("studio.blocs.ordre");
  const depart = useMemo(() => ordreDeDepart(props.elements, `${graine ?? ""}:${blocId}`).map((e) => e.id), [props.elements, graine, blocId]);
  const parId = new Map(props.elements.map((e) => [e.id, e]));
  const actuel = reponse?.ordre?.length === props.elements.length && reponse.ordre.every((id) => parId.has(id)) ? reponse.ordre : depart;
  const actif = !!onReponse && !corrige;
  const note = corrige ? grade(props, { ordre: actuel }) : null;
  const deplacer = (i: number, sens: -1 | 1) => {
    const suite = [...actuel];
    [suite[i], suite[i + sens]] = [suite[i + sens], suite[i]];
    onReponse?.({ ordre: suite });
  };
  const bouton = "flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary hover:bg-sauge hover:text-vert disabled:opacity-25";

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      {props.consigne && <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>}
      <ol className="flex flex-col gap-2" aria-label={t("liste")}>
        {actuel.map((id, i) => {
          const e = parId.get(id)!;
          const juste = corrige ? props.elements[i]?.id === id : null;
          return (
            <li key={id} className={`flex min-h-12 items-center gap-2 rounded-xl border-2 px-2 ${juste === true ? "border-succes-texte bg-succes-fond" : juste === false ? "border-erreur-texte bg-erreur-fond" : "border-space-border bg-space-surface"}`}>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sauge font-bold text-vert">{i + 1}</span>
              <span className="min-w-0 flex-1 text-ink-primary" dir="auto">{e.texte}</span>
              {actif && (
                <>
                  <button type="button" onClick={() => deplacer(i, -1)} disabled={i === 0} aria-label={t("monter", { texte: e.texte })} className={bouton}><ArrowUp className="h-5 w-5" aria-hidden /></button>
                  <button type="button" onClick={() => deplacer(i, 1)} disabled={i === actuel.length - 1} aria-label={t("descendre", { texte: e.texte })} className={bouton}><ArrowDown className="h-5 w-5" aria-hidden /></button>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {note && <p className="text-sm font-semibold text-ink-secondary">{t("score", { points: note.points, sur: note.sur })}</p>}
      <BarreVerification corrige={corrige} juste={note ? note.points === note.sur : null} onVerifier={onVerifier} onRecommencer={onRecommencer} />
    </div>
  );
}
