"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/ui/switch";
import { modifierConfortLectureAction } from "./actions";
import type { PrefsConfortLecture } from "@/lib/confort-lecture";

const REGLAGES: { champ: keyof PrefsConfortLecture; label: string; description: string }[] = [
  {
    champ: "confortPoliceAdaptee",
    label: "Police adaptée",
    description: "Des lettres plus espacées et plus faciles à distinguer (b/d, p/q).",
  },
  {
    champ: "confortInterlignage",
    label: "Interlignage augmenté",
    description: "Plus d'espace entre les lignes de texte des cours.",
  },
  {
    champ: "confortFondTeinte",
    label: "Fond teinté",
    description: "Un fond crème à la place du blanc pur, moins agressif pour les yeux.",
  },
  {
    champ: "confortAnimationsReduites",
    label: "Réduire les animations",
    description: "Désactive les transitions et animations non essentielles, partout sur la plateforme.",
  },
];

export function ConfortLectureForm({ prefs }: { prefs: PrefsConfortLecture }) {
  const [valeurs, setValeurs] = useState(prefs);
  const [isPending, startTransition] = useTransition();

  function basculer(champ: keyof PrefsConfortLecture) {
    const nouvelleValeur = !valeurs[champ];
    setValeurs((prev) => ({ ...prev, [champ]: nouvelleValeur }));
    const formData = new FormData();
    formData.set("champ", champ);
    formData.set("valeur", String(nouvelleValeur));
    startTransition(() => modifierConfortLectureAction(formData));
  }

  return (
    <ul className="flex flex-col divide-y divide-space-border">
      {REGLAGES.map(({ champ, label, description }) => (
        <li key={champ} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <div>
            <p className="text-sm font-medium text-ink-primary">{label}</p>
            <p className="text-xs text-ink-secondary">{description}</p>
          </div>
          <Switch
            checked={valeurs[champ]}
            onChange={() => basculer(champ)}
            disabled={isPending}
            label={label}
          />
        </li>
      ))}
    </ul>
  );
}
