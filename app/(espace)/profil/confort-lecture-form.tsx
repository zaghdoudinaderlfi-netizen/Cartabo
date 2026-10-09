"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/switch";
import { modifierConfortLectureAction } from "./actions";
import type { PrefsConfortLecture } from "@/lib/confort-lecture";

const REGLAGES: (keyof PrefsConfortLecture)[] = [
  "confortPoliceAdaptee",
  "confortInterlignage",
  "confortFondTeinte",
  "confortAnimationsReduites",
];

export function ConfortLectureForm({ prefs }: { prefs: PrefsConfortLecture }) {
  const t = useTranslations("profil.confort.reglages");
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
      {REGLAGES.map((champ) => (
        <li key={champ} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
          <div>
            <p className="text-sm font-medium text-ink-primary">{t(`${champ}.label`)}</p>
            <p className="text-xs text-ink-secondary">{t(`${champ}.description`)}</p>
          </div>
          <Switch
            checked={valeurs[champ]}
            onChange={() => basculer(champ)}
            disabled={isPending}
            label={t(`${champ}.label`)}
          />
        </li>
      ))}
    </ul>
  );
}
