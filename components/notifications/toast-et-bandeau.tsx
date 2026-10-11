"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";
import { PastilleNotification, lienInterne } from "./centre";
import { useNotifications } from "./notifications-provider";

const DUREE_MS = 6000;

/**
 * Toast d'arrivée : en bas à droite sur ordinateur, en haut sous l'en-tête sur
 * téléphone (pour ne pas cacher la barre du bas). Un seul à la fois ; il se
 * ferme après six secondes, attend tant que la souris est dessus, et se
 * chasse d'un glissement vers le haut. La zone est annoncée aux lecteurs
 * d'écran, avec insistance pour une notification urgente.
 */
export function ToastNotification() {
  const t = useTranslations("notifications");
  const router = useRouter();
  const { toast, fermerToast, marquerLue } = useNotifications();
  const [pause, setPause] = useState(false);
  const depart = useRef<number | null>(null);

  useEffect(() => {
    if (!toast || pause) return;
    const minuteur = setTimeout(fermerToast, DUREE_MS);
    return () => clearTimeout(minuteur);
  }, [toast, pause, fermerToast]);

  const n = toast?.notification;
  const urgent = n?.priorite === "URGENTE";

  return (
    <div aria-live={urgent ? "assertive" : "polite"} aria-atomic="true" className="pointer-events-none fixed inset-x-3 top-[4.5rem] z-[65] flex justify-center lg:inset-x-auto lg:bottom-24 lg:end-6 lg:top-auto">
      {toast && n && (
        <div
          key={`${n.id}-${toast.nombre}`}
          className="toast-notif pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl p-3 shadow-flottante"
          onMouseEnter={() => setPause(true)}
          onMouseLeave={() => setPause(false)}
          onTouchStart={(e) => { depart.current = e.touches[0].clientY; }}
          onTouchEnd={(e) => {
            if (depart.current !== null && depart.current - e.changedTouches[0].clientY > 30) fermerToast();
            depart.current = null;
          }}
        >
          <PastilleNotification type={n.type} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold" dir="auto">{toast.nombre > 1 ? t("plusieurs", { nombre: toast.nombre }) : n.titre}</p>
            {(toast.nombre > 1 ? n.titre : n.corps) && <p className="truncate text-sm opacity-80" dir="auto">{toast.nombre > 1 ? n.titre : n.corps}</p>}
          </div>
          <button
            type="button"
            onClick={() => { marquerLue(n); fermerToast(); router.push(lienInterne(n.lien)); }}
            className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-bold text-cuir hover:underline"
          >
            {t("ouvrir")}
          </button>
          <button type="button" onClick={fermerToast} aria-label={t("fermer")} className="flex h-11 w-8 shrink-0 items-center justify-center opacity-70 hover:opacity-100">
            <Icon name="fermer" size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

/** Bandeau en haut du contenu pour les notifications urgentes et les annonces importantes : il reste jusqu'à la lecture ou la fermeture. */
export function BandeauPrioritaire() {
  const t = useTranslations("notifications");
  const router = useRouter();
  const { etat, marquerLue } = useNotifications();
  if (etat.prioritaires.length === 0) return null;

  return (
    <div className="mb-4 flex flex-col gap-2 print:hidden" role="region" aria-label={t("nouveau")}>
      {etat.prioritaires.map((n) => (
        <div key={n.id} className="bandeau-prioritaire flex items-center gap-3 rounded-xl px-4 py-2">
          <Icon name="annonces" size={22} className="shrink-0" />
          <p className="min-w-0 flex-1 text-sm" dir="auto">
            <strong>{n.titre}</strong>
            {n.corps && <span> — {n.corps}</span>}
          </p>
          <button type="button" onClick={() => { marquerLue(n); router.push(lienInterne(n.lien)); }} className="min-h-11 shrink-0 rounded-lg px-2 text-sm font-bold underline underline-offset-2">
            {t("ouvrir")}
          </button>
          <button type="button" onClick={() => marquerLue(n)} aria-label={t("fermer")} className="flex h-11 w-9 shrink-0 items-center justify-center">
            <Icon name="fermer" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
