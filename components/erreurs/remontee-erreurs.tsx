"use client";

import { useEffect } from "react";
import { filtreDEnvoi, type ErreurClient } from "@/lib/erreurs-client";

const autorise = filtreDEnvoi();

/** Envoie une erreur du navigateur au serveur, sans jamais en provoquer une autre. */
export function signalerErreur(e: Omit<ErreurClient, "page" | "navigateur">) {
  try {
    const charge: ErreurClient = { ...e, message: (e.message || "inconnue").slice(0, 2000), pile: e.pile?.slice(0, 8000), page: window.location.pathname, navigateur: navigator.userAgent.slice(0, 400) };
    if (!autorise(charge)) return;
    const corps = JSON.stringify(charge);
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/erreurs", new Blob([corps], { type: "application/json" })))) {
      void fetch("/api/erreurs", { method: "POST", headers: { "Content-Type": "application/json" }, body: corps, keepalive: true }).catch(() => undefined);
    }
  } catch {
    // Signaler ne doit jamais casser la page.
  }
}

/** Écoute les erreurs non attrapées de toute la page (monté une fois dans la mise en page racine). */
export function RemonteeErreurs() {
  useEffect(() => {
    const surErreur = (ev: ErrorEvent) => {
      // Erreurs de scripts d'autres sites (extensions, publicités) : sans détail utile.
      if (!ev.message || ev.message === "Script error.") return;
      signalerErreur({ type: "globale", nom: ev.error?.name, message: ev.message, pile: ev.error?.stack });
    };
    const surPromesse = (ev: PromiseRejectionEvent) => {
      const r = ev.reason;
      signalerErreur({ type: "promesse", nom: r?.name, message: r instanceof Error ? r.message : String(r).slice(0, 500), pile: r?.stack });
    };
    window.addEventListener("error", surErreur);
    window.addEventListener("unhandledrejection", surPromesse);
    return () => {
      window.removeEventListener("error", surErreur);
      window.removeEventListener("unhandledrejection", surPromesse);
    };
  }, []);
  return null;
}
