"use client";

import { useEffect } from "react";

const INTERVALLE_MS = 30_000;

/**
 * Signale périodiquement que l'élève est connecté (voir lib/presence.ts —
 * un prof est considéré déconnecté après ~60s sans battement). Ne rend rien
 * à l'écran. En pause quand l'onglet est masqué : un onglet oublié en
 * arrière-plan arrête d'appeler le serveur (et finit par apparaître
 * "déconnecté", ce qui est le comportement attendu).
 */
export function PresenceHeartbeat() {
  useEffect(() => {
    const envoyer = () => {
      if (document.hidden) return;
      fetch("/api/presence/heartbeat", { method: "POST", cache: "no-store" }).catch(() => {
        // Battement raté (réseau, etc.) — sans conséquence, on réessaiera au prochain intervalle.
      });
    };

    envoyer();
    const id = setInterval(envoyer, INTERVALLE_MS);
    const surVisibilite = () => {
      if (!document.hidden) envoyer();
    };
    document.addEventListener("visibilitychange", surVisibilite);

    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", surVisibilite);
    };
  }, []);

  return null;
}
