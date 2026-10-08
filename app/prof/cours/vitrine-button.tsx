"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { Reglage } from "@/components/ui/reglage";
import { basculerVitrineAction } from "./actions";

export function VitrineButton({
  coursId,
  enVitrine: enVitrineInitial,
}: {
  coursId: string;
  enVitrine: boolean;
}) {
  // État local mis à jour immédiatement au clic (optimiste) : sans lui,
  // l'affichage n'aurait bougé qu'après revalidation complète de la page.
  const [enVitrine, setEnVitrine] = useState(enVitrineInitial);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const nouvelleValeur = !enVitrine;
    setEnVitrine(nouvelleValeur);
    const formData = new FormData();
    formData.set("coursId", coursId);
    formData.set("enVitrine", String(nouvelleValeur));
    startTransition(() => basculerVitrineAction(formData));
  }

  return (
    <Reglage
      icone={Sparkles}
      titre="Vitrine d'accueil"
      description={enVitrine ? "Affiché sur la page d'accueil" : "Non affiché sur l'accueil"}
      aide="Mettre un cours en vitrine le rend public automatiquement"
      actif={enVitrine}
      onChange={handleToggle}
      disabled={isPending}
      ton="amber"
    />
  );
}
