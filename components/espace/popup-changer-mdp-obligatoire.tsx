"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { changerMdpAction } from "@/app/(espace)/profil/actions";
import { ChangerMdpForm } from "@/components/profil/changer-mdp-form";

/**
 * Fenêtre bloquante affichée à la place du tableau de bord tant que l'élève
 * n'a pas changé le mot de passe temporaire donné par son professeur —
 * avant, il atterrissait directement sur la page profil (redirigée par
 * auth.config.ts) au milieu d'autres réglages, sans qu'il soit évident
 * qu'un changement était obligatoire pour que le reste du site fonctionne.
 */
export function PopupChangerMdpObligatoire() {
  const [ferme, setFerme] = useState(false);

  if (ferme) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-sm rounded-2xl border border-space-border bg-space-surface p-6 shadow-2xl">
        <div className="mb-3 flex items-center gap-2 text-neon-cyan">
          <KeyRound className="h-5 w-5" />
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            Nouveau mot de passe requis
          </h2>
        </div>

        <ChangerMdpForm action={changerMdpAction} forcé onSuccess={() => setFerme(true)} />
      </div>
    </div>
  );
}
