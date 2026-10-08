"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Reglage } from "@/components/ui/reglage";
import { basculerVisibiliteElevesAction } from "./actions";

export function VisibiliteToggle({
  coursId,
  visibleEleves: visibleElevesInitial,
}: {
  coursId: string;
  visibleEleves: boolean;
}) {
  // État local mis à jour immédiatement au clic (optimiste) : sans lui,
  // l'affichage n'aurait bougé qu'après revalidation complète de la page.
  const [visibleEleves, setVisibleEleves] = useState(visibleElevesInitial);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const nouvelleValeur = !visibleEleves;
    setVisibleEleves(nouvelleValeur);
    const formData = new FormData();
    formData.set("coursId", coursId);
    formData.set("visible", String(nouvelleValeur));
    startTransition(() => basculerVisibiliteElevesAction(formData));
  }

  return (
    <Reglage
      icone={visibleEleves ? Eye : EyeOff}
      titre="Visible aux élèves"
      description={visibleEleves ? "Les élèves voient ce cours" : "Masqué pour les élèves"}
      actif={visibleEleves}
      onChange={handleToggle}
      disabled={isPending}
      ton="emerald"
    />
  );
}
