"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ImageIcon } from "lucide-react";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import { BarreVerification } from "../commun";
import { grade } from "./grade";
import { banque, type PropsImageLegendee, type ReponseImageLegendee } from "./schema";

/**
 * Image légendée. Trois façons de poser une étiquette sur un repère : la
 * glisser sur le repère, la toucher puis toucher le repère, ou la choisir dans
 * la liste sous l'image (au clavier).
 */
export function Viewer({ props, blocId, reponse, onReponse, corrige, onVerifier, onRecommencer }: ViewerProps<PropsImageLegendee, ReponseImageLegendee>) {
  const t = useTranslations("studio.blocs.imageLegendee");
  const { adresse } = useMedias();
  const [tenue, setTenue] = useState<string | null>(null);
  const etiquettes = reponse?.etiquettes ?? {};
  const actif = !!onReponse && !corrige;
  const liste = banque(props);
  const src = props.chemin ? adresse(props.chemin) : null;
  const note = corrige ? grade(props, reponse ?? { etiquettes: {} }) : null;
  const poser = (zoneId: string, etiquette: string) => {
    if (!actif) return;
    onReponse?.({ etiquettes: { ...etiquettes, [zoneId]: etiquette } });
    setTenue(null);
  };
  const justeDe = (zoneId: string) => {
    if (!corrige) return null;
    const z = props.zones.find((x) => x.id === zoneId)!;
    return (etiquettes[zoneId] ?? "").trim().toLowerCase() === z.etiquette.trim().toLowerCase();
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      {props.consigne && <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>}
      {actif && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("etiquettes")}>
          {liste.map((e) => (
            <button key={e} type="button" draggable onDragStart={(ev) => ev.dataTransfer.setData("text/plain", e)} onClick={() => setTenue(tenue === e ? null : e)} aria-pressed={tenue === e} className={`min-h-11 cursor-grab rounded-xl border-2 px-3 text-sm font-semibold ${tenue === e ? "border-cuir bg-cuir/25 text-ink-primary" : "border-vert/50 bg-sauge/50 text-vert"}`} dir="auto">
              {e}
            </button>
          ))}
        </div>
      )}
      {tenue && <p className="text-xs text-ink-muted">{t("toucherRepere")}</p>}
      <div className="relative mx-auto w-full max-w-2xl" dir="ltr">
        {src ? (
          <img src={src} alt={props.alt} className="block w-full rounded-xl" draggable={false} />
        ) : (
          <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-space-surface2 text-ink-muted" role="img" aria-label={props.alt || t("absente")}><ImageIcon className="h-10 w-10" aria-hidden /></div>
        )}
        {props.zones.map((z, i) => {
          const juste = justeDe(z.id);
          return (
            <button
              key={z.id}
              type="button"
              disabled={!actif}
              onClick={() => tenue && poser(z.id, tenue)}
              onDragOver={(e) => actif && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                poser(z.id, e.dataTransfer.getData("text/plain"));
              }}
              aria-label={t("repereN", { n: i + 1 })}
              className={`absolute flex min-h-9 min-w-9 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border-2 px-2 text-sm font-bold shadow-flottante ${juste === true ? "border-succes-texte bg-succes-fond text-succes-texte" : juste === false ? "border-erreur-texte bg-erreur-fond text-erreur-texte" : "border-white bg-vert text-craie"}`}
              style={{ left: `${z.x}%`, top: `${z.y}%` }}
            >
              {i + 1}
              {etiquettes[z.id] && <span className="max-w-40 truncate rounded bg-white/90 px-1 text-xs text-encre" dir="auto">{etiquettes[z.id]}</span>}
            </button>
          );
        })}
      </div>
      <ol className="grid gap-2 sm:grid-cols-2">
        {props.zones.map((z, i) => (
          <li key={z.id} className="flex items-center gap-2">
            <label htmlFor={`${blocId}-${z.id}`} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-vert font-bold text-craie">{i + 1}</label>
            <select id={`${blocId}-${z.id}`} value={etiquettes[z.id] ?? ""} disabled={!actif} onChange={(e) => poser(z.id, e.target.value)} className="input min-h-11 min-w-0 flex-1">
              <option value="">—</option>
              {liste.map((e) => <option key={e} value={e}>{e}</option>)}
            </select>
            {justeDe(z.id) === false && <span className="text-xs font-bold text-succes-texte" dir="auto">{z.etiquette}</span>}
          </li>
        ))}
      </ol>
      {note && <p className="text-sm font-semibold text-ink-secondary">{t("score", { points: note.points, sur: note.sur })}</p>}
      <BarreVerification corrige={corrige} juste={note ? note.points === note.sur : null} onVerifier={onVerifier} onRecommencer={onRecommencer} desactive={Object.keys(etiquettes).length === 0} />
    </div>
  );
}
