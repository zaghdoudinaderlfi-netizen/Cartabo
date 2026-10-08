"use client";

import { useState, useTransition } from "react";
import { CalendarClock } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { modifierDateLimiteDepotAction } from "./actions";

export function DateLimiteDepotInput({
  coursId,
  dateLimiteDepot,
}: {
  coursId: string;
  dateLimiteDepot: string | null;
}) {
  const [valeur, setValeur] = useState(dateLimiteDepot ?? "");
  const [isPending, startTransition] = useTransition();
  const { addToast } = useToast();

  function enregistrer(nouvelleValeur: string) {
    if (nouvelleValeur === (dateLimiteDepot ?? "")) return;

    startTransition(async () => {
      const res = await modifierDateLimiteDepotAction(coursId, nouvelleValeur);
      if (res.ok) {
        addToast({
          type: "success",
          message: nouvelleValeur ? "Délai de dépôt enregistré." : "Délai de dépôt retiré.",
        });
      } else {
        setValeur(dateLimiteDepot ?? "");
        addToast({ type: "error", message: res.erreur ?? "Erreur inconnue." });
      }
    });
  }

  return (
    <label
      title="Délai de dépôt — laisser vide pour un dépôt toujours ouvert"
      className={`flex w-full items-center gap-3 rounded-xl border border-space-border bg-space-surface2/40 p-2.5 ${
        isPending ? "opacity-50" : ""
      }`}
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-space-border/50 text-ink-muted">
        <CalendarClock className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium leading-tight text-ink-primary">Date limite</span>
        <span className="block truncate text-xs text-ink-muted">
          {valeur ? "Dépôt fermé après cette date" : "Vide = dépôt toujours ouvert"}
        </span>
      </span>
      <input
        type="date"
        value={valeur}
        disabled={isPending}
        onChange={(e) => setValeur(e.target.value)}
        onBlur={(e) => enregistrer(e.target.value)}
        className="rounded-md border border-space-border bg-space-surface2 px-2 py-1 text-xs text-ink-primary outline-none focus-visible:border-neon-cyan/60"
      />
    </label>
  );
}
