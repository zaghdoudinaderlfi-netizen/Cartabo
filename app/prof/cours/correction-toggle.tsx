"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import { Reglage } from "@/components/ui/reglage";
import { basculerCorrectionVisibleAction } from "./actions";

export function CorrectionToggle({
  coursId,
  correctionVisible: correctionVisibleInitiale,
}: {
  coursId: string;
  correctionVisible: boolean;
}) {
  // État local mis à jour immédiatement au clic (optimiste) : sans lui,
  // l'affichage n'aurait bougé qu'après revalidation complète de la page.
  const [correctionVisible, setCorrectionVisible] = useState(correctionVisibleInitiale);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const nouvelleValeur = !correctionVisible;
    setCorrectionVisible(nouvelleValeur);
    const formData = new FormData();
    formData.set("coursId", coursId);
    formData.set("correctionVisible", String(nouvelleValeur));
    startTransition(() => basculerCorrectionVisibleAction(formData));
  }

  return (
    <Reglage
      icone={CheckCircle2}
      titre="Corrigé visible"
      description={correctionVisible ? "Les élèves voient les corrections" : "Corrections masquées"}
      actif={correctionVisible}
      onChange={handleToggle}
      disabled={isPending}
      ton="violet"
    />
  );
}
