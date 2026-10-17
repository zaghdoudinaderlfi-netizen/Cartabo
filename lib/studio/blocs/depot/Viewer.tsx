"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Camera, Loader2, Paperclip, Trash2, Upload } from "lucide-react";
import type { ViewerProps } from "../types";
import { useMedias } from "../medias-contexte";
import { acceptDe, fichierPermis, type PropsDepot, type ReponseDepot } from "./schema";

const taille = (o: number) => (o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / (1024 * 1024)).toFixed(1)} Mo`);
type Fichier = { id: string; nom: string; taille: number };

/**
 * Dépôt de fichier. Dans la copie de l'élève (`deposer` fourni par la page),
 * le fichier part directement vers le stockage. Dans l'aperçu du studio, il
 * reste sur l'appareil : seule la liste s'affiche.
 */
export function Viewer({ props, blocId, reponse, onReponse, corrige }: ViewerProps<PropsDepot, ReponseDepot>) {
  const t = useTranslations("studio.blocs.depot");
  const { deposer, retirer, adresseFichier } = useMedias();
  const reel = !!deposer && !!onReponse;
  const [locaux, setLocaux] = useState<Fichier[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const fichiers: Fichier[] = reel || corrige || !onReponse ? reponse?.fichiers ?? [] : locaux;
  const modifiable = !!onReponse && !corrige;
  const plein = fichiers.length >= props.fichiersMax;

  const ajouter = async (liste: FileList | null) => {
    setErreur(null);
    const choisis = Array.from(liste ?? []);
    for (const c of [champ.current, camera.current]) if (c) c.value = "";
    let nombre = fichiers.length;
    for (const f of choisis) {
      const refus = fichierPermis(props, f.name, f.size);
      if (refus) {
        setErreur(t(`refus.${refus}`, { max: props.tailleMaxMo }));
        continue;
      }
      if (nombre >= props.fichiersMax) {
        setErreur(t("refus.nombre", { max: props.fichiersMax }));
        break;
      }
      nombre++;
      if (reel) {
        setEnvoi(true);
        const echec = await deposer!(blocId, f);
        setEnvoi(false);
        if (echec) setErreur(t(`refus.${echec}`, { max: props.tailleMaxMo }));
      } else setLocaux((l) => [...l, { id: `${Date.now()}-${f.name}`, nom: f.name, taille: f.size }]);
    }
  };

  const enlever = async (f: Fichier) => {
    if (reel) await retirer?.(blocId, f.id);
    else setLocaux((l) => l.filter((x) => x.id !== f.id));
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>
      <p className="text-xs text-ink-muted">{t("permis", { formats: props.formats.map((f) => t(`formats.${f}`)).join(", "), max: props.tailleMaxMo, n: props.fichiersMax })}</p>
      {fichiers.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {fichiers.map((f) => {
            const lien = adresseFichier?.(f.id);
            return (
              <li key={f.id} className="flex min-h-11 items-center gap-2 rounded-xl bg-space-surface2 px-3 text-sm">
                <Paperclip className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
                {lien ? (
                  <a href={lien} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-vert underline" dir="auto">{f.nom}</a>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-ink-primary" dir="auto">{f.nom}</span>
                )}
                <span className="text-xs text-ink-muted">{taille(f.taille)}</span>
                {modifiable && (
                  <button type="button" onClick={() => void enlever(f)} aria-label={t("retirer", { nom: f.nom })} className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary hover:text-erreur-texte">
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {modifiable && !plein && (
        <div className="flex flex-wrap gap-2">
          <label className="btn-secondary min-h-11 cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-60" aria-disabled={envoi}>
            {envoi ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
            {t(envoi ? "envoi" : "choisir")}
            <input ref={champ} id={`${blocId}-depot`} type="file" accept={acceptDe(props)} multiple={props.fichiersMax > 1} disabled={envoi} className="sr-only" onChange={(e) => void ajouter(e.target.files)} />
          </label>
          {props.camera && props.formats.includes("image") && (
            <label className="btn-secondary min-h-11 cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-60" aria-disabled={envoi}>
              <Camera className="h-4 w-4" aria-hidden />
              {t("photo")}
              <input ref={camera} type="file" accept="image/*" capture="environment" disabled={envoi} className="sr-only" onChange={(e) => void ajouter(e.target.files)} />
            </label>
          )}
        </div>
      )}
      {erreur && <p role="alert" className="text-sm text-erreur-texte">{erreur}</p>}
      {modifiable && !reel && <p className="text-xs text-ink-muted">{t("apercuSansEnvoi")}</p>}
    </div>
  );
}
