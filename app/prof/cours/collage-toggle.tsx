"use client";

import { useState, useTransition } from "react";
import { ClipboardPaste } from "lucide-react";
import { Reglage } from "@/components/ui/reglage";
import { basculerCollageAutoriseAction } from "./actions";

export function CollageToggle({
  coursId,
  collageAutorise: collageAutoriseInitial,
  correctionVisible,
}: {
  coursId: string;
  collageAutorise: boolean;
  correctionVisible: boolean;
}) {
  const [collageAutorise, setCollageAutorise] = useState(collageAutoriseInitial);
  const [isPending, startTransition] = useTransition();

  // Corrigé visible => copier-coller forcé (voir collageAutorise dans
  // lib/cours-interactif.ts) : le réglage propre au cours est mis de côté.
  const actif = collageAutorise || correctionVisible;

  function handleToggle() {
    const nouvelleValeur = !collageAutorise;
    setCollageAutorise(nouvelleValeur);
    const formData = new FormData();
    formData.set("coursId", coursId);
    formData.set("collageAutorise", String(nouvelleValeur));
    startTransition(() => basculerCollageAutoriseAction(formData));
  }

  return (
    <Reglage
      icone={ClipboardPaste}
      titre="Copier-coller"
      description={
        correctionVisible
          ? "Activé : le corrigé est visible"
          : actif
            ? "Autorisé dans les zones de code"
            : "Bloqué dans les zones de code"
      }
      aide={correctionVisible ? "Activé automatiquement tant que le corrigé est visible" : undefined}
      actif={actif}
      onChange={handleToggle}
      disabled={isPending || correctionVisible}
      ton="emerald"
    />
  );
}
