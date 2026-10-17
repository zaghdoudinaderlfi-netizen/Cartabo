"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Upload } from "lucide-react";
import { SORTES_MEDIA, acceptDe, type SorteMedia } from "../medias";
import { useMedias } from "./medias-contexte";

/** Bouton d'envoi d'une image ou d'une vidéo vers le stockage, pour les outils du studio. */
export function EnvoiMedia({ sorte, libelle, onEnvoye }: { sorte: SorteMedia; libelle: string; onEnvoye: (chemin: string) => void }) {
  const t = useTranslations("studio.medias");
  const { envoyer } = useMedias();
  const champ = useRef<HTMLInputElement>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  if (!envoyer) return null;

  async function choisir(fichier: File) {
    setErreur(null);
    if (fichier.size > SORTES_MEDIA[sorte].tailleMax) return setErreur(t("erreurs.mediaTaille", { max: SORTES_MEDIA[sorte].tailleMax / (1024 * 1024) }));
    setEnvoi(true);
    try {
      const resultat = await envoyer!(fichier, sorte);
      if (resultat.ok) onEnvoye(resultat.chemin);
      else setErreur(t(`erreurs.${resultat.erreur}`, { max: SORTES_MEDIA[sorte].tailleMax / (1024 * 1024) }));
    } finally {
      setEnvoi(false);
      if (champ.current) champ.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label className="btn-secondary min-h-11 w-fit cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-60" aria-disabled={envoi}>
        {envoi ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
        {envoi ? t("envoiEnCours") : libelle}
        <input ref={champ} type="file" accept={acceptDe(sorte)} disabled={envoi} className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void choisir(f); }} />
      </label>
      <p className="text-xs text-ink-muted">{t(`formats.${sorte}`, { max: SORTES_MEDIA[sorte].tailleMax / (1024 * 1024) })}</p>
      {erreur && <p role="alert" className="text-sm text-erreur-texte">{erreur}</p>}
    </div>
  );
}
