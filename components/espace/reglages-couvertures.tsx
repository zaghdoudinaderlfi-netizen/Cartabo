"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ImageUp, Loader2, RotateCcw } from "lucide-react";
import { confirmerCouvertureAction, preparerCouvertureAction, retirerCouvertureAction } from "@/app/(espace)/direction/couvertures-actions";
import { couvertureDuJour, themeDeLaMatiere } from "@/lib/couvertures";
import { useToast } from "@/components/ui/toast";

/** Poids maximal (le serveur le vérifie aussi, lib/couvertures-serveur.ts). */
const OCTETS_MAX = 200 * 1024;
const LARGEUR_MAX = 1600;

function versWebp(canvas: HTMLCanvasElement, qualite: number): Promise<Blob> {
  return new Promise((ok, ko) => canvas.toBlob((b) => (b ? ok(b) : ko(new Error("image illisible"))), "image/webp", qualite));
}

/** La photo redimensionnée en WebP de moins de 200 Ko : on baisse la qualité, puis la taille. */
async function photoAllegee(fichier: File): Promise<Blob> {
  const image = await createImageBitmap(fichier);
  let largeur = Math.min(LARGEUR_MAX, image.width);
  for (let essai = 0; essai < 6; essai++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(largeur);
    canvas.height = Math.round((image.height * largeur) / image.width);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const qualite of [0.82, 0.7, 0.58, 0.46]) {
      const blob = await versWebp(canvas, qualite);
      if (blob.size <= OCTETS_MAX) return blob;
    }
    largeur *= 0.75;
  }
  throw new Error("trop lourde");
}

type Ligne = { cle: string; nom: string; code: string | null; photo: string | null };

/**
 * Couvertures des tableaux de bord (direction) : pour l'établissement et
 * chaque matière, l'image actuelle ; « Remplacer par une photo » l'envoie
 * directement au stockage (redimensionnée en WebP de moins de 200 Ko),
 * « Revenir à l'image de la matière » la retire.
 */
export function ReglagesCouvertures({ lignes }: { lignes: Ligne[] }) {
  const t = useTranslations("commun.couverture.reglages");
  const langue = useLocale() === "ar" ? "ar" : "fr";
  const router = useRouter();
  const { addToast } = useToast();
  const [enCours, setEnCours] = useState<string | null>(null);

  async function envoyer(cle: string, fichier: File | undefined) {
    if (!fichier) return;
    setEnCours(cle);
    try {
      const blob = await photoAllegee(fichier).catch(() => null);
      if (!blob) return addToast({ type: "error", message: t("illisible") });
      const prepare = await preparerCouvertureAction({ cle, taille: blob.size });
      if (!prepare.ok) return addToast({ type: "error", message: t(`erreurs.${prepare.erreur}`) });
      const depot = await fetch(prepare.adresse, { method: "PUT", headers: { "content-type": "image/webp", "x-upsert": "true" }, body: blob }).catch(() => null);
      if (!depot?.ok) return addToast({ type: "error", message: t("erreurs.stockage") });
      const r = await confirmerCouvertureAction({ cle });
      if (!r.ok) return addToast({ type: "error", message: t(`erreurs.${r.erreur}`) });
      addToast({ type: "success", message: t("enregistree") });
      router.refresh();
    } finally {
      setEnCours(null);
    }
  }

  async function retirer(cle: string) {
    setEnCours(cle);
    const r = await retirerCouvertureAction({ cle }).catch(() => null);
    setEnCours(null);
    if (r?.ok) router.refresh();
    else addToast({ type: "error", message: t("erreurs.stockage") });
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {lignes.map((l) => {
        const image = l.photo ?? couvertureDuJour(themeDeLaMatiere(l.code), langue).image.src;
        const occupe = enCours === l.cle;
        return (
          <li key={l.cle} className="flex flex-col overflow-hidden rounded-2xl border border-space-border bg-space-surface">
            <img src={image} alt="" className="h-24 w-full object-cover" />
            <div className="flex flex-col gap-2 p-3">
              <p className="font-semibold text-ink-primary" dir="auto">
                {l.nom}
                {l.photo && <span className="ms-2 rounded-full bg-sauge px-2 py-0.5 text-xs font-bold text-vert">{t("photoPerso")}</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                <label className="btn-secondary min-h-11 cursor-pointer aria-disabled:pointer-events-none aria-disabled:opacity-60" aria-disabled={occupe}>
                  {occupe ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <ImageUp className="h-4 w-4" aria-hidden />}
                  {t("remplacer")}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={occupe} onChange={(e) => { void envoyer(l.cle, e.target.files?.[0]); e.target.value = ""; }} />
                </label>
                {l.photo && (
                  <button type="button" onClick={() => void retirer(l.cle)} disabled={occupe} className="btn-ghost min-h-11">
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    {t(l.code === null ? "retirerEtablissement" : "retirer")}
                  </button>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
