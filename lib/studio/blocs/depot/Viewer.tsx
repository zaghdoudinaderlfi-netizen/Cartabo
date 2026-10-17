"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Camera, Paperclip, Trash2, Upload } from "lucide-react";
import type { ViewerProps } from "../types";
import { acceptDe, fichierPermis, type PropsDepot, type ReponseDepot } from "./schema";

const taille = (o: number) => (o < 1024 * 1024 ? `${Math.max(1, Math.round(o / 1024))} Ko` : `${(o / (1024 * 1024)).toFixed(1)} Mo`);

/**
 * Dépôt de fichier. Pour l'instant (aperçu), les fichiers choisis restent sur
 * l'appareil : seule la liste s'affiche. L'envoi vers le stockage arrive avec
 * le lecteur de l'élève (phase 4).
 */
export function Viewer({ props, blocId, reponse, corrige }: ViewerProps<PropsDepot, ReponseDepot>) {
  const t = useTranslations("studio.blocs.depot");
  const [locaux, setLocaux] = useState<{ nom: string; taille: number }[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const champ = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const fichiers = reponse?.fichiers ?? locaux;
  const plein = fichiers.length >= props.fichiersMax;

  const ajouter = (liste: FileList | null) => {
    setErreur(null);
    const suivants = [...fichiers];
    for (const f of Array.from(liste ?? [])) {
      const refus = fichierPermis(props, f.name, f.size);
      if (refus) {
        setErreur(t(`refus.${refus}`, { max: props.tailleMaxMo }));
        continue;
      }
      if (suivants.length >= props.fichiersMax) {
        setErreur(t("refus.nombre", { max: props.fichiersMax }));
        break;
      }
      suivants.push({ nom: f.name, taille: f.size });
    }
    setLocaux(suivants.map((f) => ({ nom: f.nom, taille: f.taille })));
    for (const c of [champ.current, camera.current]) if (c) c.value = "";
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-space-border p-4">
      <p className="whitespace-pre-wrap font-heading text-lg font-bold text-ink-primary" dir="auto">{props.consigne}</p>
      <p className="text-xs text-ink-muted">{t("permis", { formats: props.formats.map((f) => t(`formats.${f}`)).join(", "), max: props.tailleMaxMo, n: props.fichiersMax })}</p>
      {fichiers.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {fichiers.map((f, i) => (
            <li key={`${f.nom}-${i}`} className="flex min-h-11 items-center gap-2 rounded-xl bg-space-surface2 px-3 text-sm">
              <Paperclip className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-ink-primary" dir="auto">{f.nom}</span>
              <span className="text-xs text-ink-muted">{taille(f.taille)}</span>
              {!corrige && (
                <button type="button" onClick={() => setLocaux(fichiers.filter((_, j) => j !== i))} aria-label={t("retirer", { nom: f.nom })} className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-secondary hover:text-erreur-texte">
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {!corrige && !plein && (
        <div className="flex flex-wrap gap-2">
          <label className="btn-secondary min-h-11 cursor-pointer">
            <Upload className="h-4 w-4" aria-hidden />
            {t("choisir")}
            <input ref={champ} id={`${blocId}-depot`} type="file" accept={acceptDe(props)} multiple={props.fichiersMax > 1} className="sr-only" onChange={(e) => ajouter(e.target.files)} />
          </label>
          {props.camera && props.formats.includes("image") && (
            <label className="btn-secondary min-h-11 cursor-pointer">
              <Camera className="h-4 w-4" aria-hidden />
              {t("photo")}
              <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => ajouter(e.target.files)} />
            </label>
          )}
        </div>
      )}
      {erreur && <p role="alert" className="text-sm text-erreur-texte">{erreur}</p>}
      {!corrige && <p className="text-xs text-ink-muted">{t("apercuSansEnvoi")}</p>}
    </div>
  );
}
