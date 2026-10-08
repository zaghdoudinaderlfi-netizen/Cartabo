"use client";

import { useState, useTransition } from "react";
import { FileUp } from "lucide-react";
import { Reglage } from "@/components/ui/reglage";
import { basculerDepotActiveAction } from "./actions";

export function DepotToggle({
  coursId,
  depotActive: depotActiveInitial,
}: {
  coursId: string;
  depotActive: boolean;
}) {
  // État local mis à jour immédiatement au clic (optimiste) : sans lui,
  // l'affichage n'aurait bougé qu'après revalidation complète de la page.
  const [depotActive, setDepotActive] = useState(depotActiveInitial);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const nouvelleValeur = !depotActive;
    setDepotActive(nouvelleValeur);
    const formData = new FormData();
    formData.set("coursId", coursId);
    formData.set("depotActive", String(nouvelleValeur));
    startTransition(() => basculerDepotActiveAction(formData));
  }

  return (
    <Reglage
      icone={FileUp}
      titre="Dépôt de compte-rendu"
      description={depotActive ? "Les élèves peuvent déposer" : "Dépôt désactivé"}
      actif={depotActive}
      onChange={handleToggle}
      disabled={isPending}
      ton="cyan"
    />
  );
}
