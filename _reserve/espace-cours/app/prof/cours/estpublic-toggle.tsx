"use client";

import { useState, useTransition } from "react";
import { Globe, Lock } from "lucide-react";
import { Reglage } from "@/components/ui/reglage";
import { basculerEstPublicAction } from "./actions";

export function EstPublicToggle({
  coursId,
  estPublic: estPublicInitial,
}: {
  coursId: string;
  estPublic: boolean;
}) {
  // État local mis à jour immédiatement au clic (optimiste) : sans lui,
  // l'affichage n'aurait bougé qu'après revalidation complète de la page.
  const [estPublic, setEstPublic] = useState(estPublicInitial);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const nouvelleValeur = !estPublic;
    setEstPublic(nouvelleValeur);
    const formData = new FormData();
    formData.set("coursId", coursId);
    formData.set("estPublic", String(nouvelleValeur));
    startTransition(() => basculerEstPublicAction(formData));
  }

  return (
    <Reglage
      icone={estPublic ? Globe : Lock}
      titre="Accès public"
      description={estPublic ? "Lisible sans connexion (/decouvrir)" : "Connexion requise"}
      actif={estPublic}
      onChange={handleToggle}
      disabled={isPending}
      ton="cyan"
    />
  );
}
