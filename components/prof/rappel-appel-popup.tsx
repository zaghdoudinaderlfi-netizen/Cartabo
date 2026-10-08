"use client";

import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";

const CLE_STOCKAGE = "rappelAppelVu";

function dansLaFenetreAutorisee(date: Date) {
  const jour = date.getDay(); // 0 = dimanche, 6 = samedi
  if (jour === 0 || jour === 6) return false;

  const minutes = date.getHours() * 60 + date.getMinutes();
  const debutPauseMidi = 12 * 60;
  const finPauseMidi = 14 * 60;
  const finJournee = 17 * 60 + 30;

  if (minutes >= debutPauseMidi && minutes < finPauseMidi) return false;
  if (minutes >= finJournee) return false;
  return true;
}

export function RappelAppelPopup() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const maintenant = new Date();
    if (!dansLaFenetreAutorisee(maintenant)) return;

    try {
      if (localStorage.getItem(CLE_STOCKAGE) === maintenant.toDateString()) return;
    } catch {
      // localStorage indisponible : on affiche quand même le rappel
    }

    setVisible(true);
  }, []);

  function fermer() {
    setVisible(false);
    try {
      localStorage.setItem(CLE_STOCKAGE, new Date().toDateString());
    } catch {
      // ignore
    }
  }

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={fermer} />
      <div className="relative w-full max-w-sm rounded-2xl border border-space-border bg-space-surface p-6 shadow-2xl">
        <div className="mb-3 flex items-center gap-2 text-neon-cyan">
          <ClipboardCheck className="h-5 w-5" />
          <h2 className="font-heading text-lg font-bold text-ink-primary">Pense à faire l&apos;appel</h2>
        </div>
        <p className="mb-4 text-sm text-ink-secondary">
          Petit rappel : n&apos;oublie pas de faire l&apos;appel pour ta classe.
        </p>
        <button type="button" onClick={fermer} className="btn-primary w-full">
          Compris
        </button>
      </div>
    </div>
  );
}
