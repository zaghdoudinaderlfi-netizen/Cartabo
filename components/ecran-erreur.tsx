"use client";

import { useEffect } from "react";
import { signalerErreur } from "@/components/erreurs/remontee-erreurs";

/**
 * Écran affiché quand une page plante dans le navigateur, à la place du
 * message brut « Application error ». Il propose de réessayer, et montre la
 * cause technique pour qu'on puisse la transmettre (capture d'écran).
 * Pas de traductions ici : l'écran doit marcher même si elles sont en cause.
 */
export function EcranErreur({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[cartabo] erreur dans la page :", error);
    // Le plantage est signalé au serveur : on le voit dans les journaux sans attendre une capture.
    signalerErreur({ type: "page", nom: error?.name, message: error?.message ?? "inconnue", pile: error?.stack, digest: error?.digest });
  }, [error]);
  const detail = [error?.name, error?.message].filter(Boolean).join(" : ").slice(0, 300);
  return (
    <div role="alert" className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="font-heading text-2xl font-extrabold text-ink-primary">Oups, cette page a rencontré un problème.</p>
      <p className="text-ink-secondary" dir="rtl" lang="ar">عذرًا، واجهت هذه الصفحة مشكلة.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => reset()} className="btn-primary min-h-11">Réessayer · إعادة المحاولة</button>
        {/* Rechargement complet voulu : la page a planté, on repart de zéro. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="btn-secondary min-h-11">Accueil · الرئيسية</a>
      </div>
      <p className="text-xs text-ink-muted">Si le problème revient, faites une capture de cet écran pour le support :</p>
      <code className="block max-w-full break-words rounded-lg bg-space-surface2 p-3 text-start text-xs text-ink-secondary" dir="ltr">
        {detail || "Erreur inconnue"}
        {error?.digest ? ` · ${error.digest}` : ""}
        {typeof window !== "undefined" ? ` · ${window.location.pathname}` : ""}
      </code>
    </div>
  );
}
