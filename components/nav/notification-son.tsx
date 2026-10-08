"use client";

import { useEffect, useRef } from "react";
import { jouerSonGeneral, jouerSonNote } from "@/lib/notification-sound";

const INTERVALLE_MS = 30_000;

type CompteParType = { GENERALE: number; NOTE: number; ABSENCE: number };

/**
 * Interroge périodiquement le nombre de notifications non lues et joue un
 * son quand il augmente — un carillon pour une note reçue, un ton neutre
 * pour le reste. Ne rend rien à l'écran ; ne joue jamais de son au premier
 * chargement (seulement sur une nouvelle arrivée détectée en cours de
 * session).
 */
export function NotificationSon({ initial }: { initial: CompteParType }) {
  const precedent = useRef<CompteParType>(initial);

  useEffect(() => {
    let annule = false;

    const rafraichir = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/notifications/compte", { cache: "no-store" });
        if (!res.ok || annule) return;
        const compte: CompteParType = await res.json();

        if (compte.NOTE > precedent.current.NOTE) {
          jouerSonNote();
        } else if (
          compte.GENERALE > precedent.current.GENERALE ||
          compte.ABSENCE > precedent.current.ABSENCE
        ) {
          jouerSonGeneral();
        }
        precedent.current = compte;
      } catch {
        // Tick raté (réseau, etc.) — sans conséquence, on réessaiera au prochain intervalle.
      }
    };

    const id = setInterval(rafraichir, INTERVALLE_MS);
    // Onglet masqué : on saute les ticks (pas d'appel réseau). Au retour,
    // rafraîchit tout de suite plutôt que d'attendre le prochain intervalle.
    const surVisibilite = () => {
      if (!document.hidden) rafraichir();
    };
    document.addEventListener("visibilitychange", surVisibilite);

    return () => {
      annule = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", surVisibilite);
    };
  }, []);

  return null;
}
