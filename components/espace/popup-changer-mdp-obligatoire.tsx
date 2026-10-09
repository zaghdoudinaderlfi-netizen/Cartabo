"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { KeyRound } from "lucide-react";
import { changerMdpAction } from "@/app/(espace)/profil/actions";
import { ChangerMdpForm } from "@/components/profil/changer-mdp-form";

/**
 * Fenêtre bloquante affichée tant que le compte garde le mot de passe
 * provisoire remis par son établissement : sans elle, la personne arrive sur
 * la page profil (redirigée par auth.config.ts) au milieu d'autres réglages,
 * sans voir que ce changement est obligatoire pour accéder au reste.
 */
export function PopupChangerMdpObligatoire() {
  const t = useTranslations("motDePasse");
  const [ferme, setFerme] = useState(false);

  if (ferme) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-sm rounded-2xl border border-space-border bg-space-surface p-6 shadow-2xl">
        <div className="mb-3 flex items-center gap-2 text-neon-cyan">
          <KeyRound className="h-5 w-5" />
          <h2 className="font-heading text-lg font-bold text-ink-primary">
            {t("requis")}
          </h2>
        </div>

        <ChangerMdpForm action={changerMdpAction} forcé onSuccess={() => setFerme(true)} />
      </div>
    </div>
  );
}
