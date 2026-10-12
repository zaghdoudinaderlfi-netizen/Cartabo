"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

type Marque = "PRESENT" | "ABSENCE" | "RETARD";
const COLONNES = [
  { valeur: "PRESENT", cle: "present", coche: "bg-succes-fond", point: "accent-emerald-600" },
  { valeur: "ABSENCE", cle: "absent", coche: "bg-erreur-fond", point: "accent-red-600" },
  { valeur: "RETARD", cle: "retard", coche: "bg-attention-fond", point: "accent-amber-600" },
] as const;

/**
 * Feuille d'appel en tableau : un élève par ligne, une colonne par état
 * (présent, absent, en retard), une cellule à cocher. Le pied compte les
 * élèves présents dans la salle au fil de la saisie. Les champs gardent le nom
 * `eleve-<id>` attendu par l'action d'enregistrement.
 */
export function TableauAppel({ eleves, marques }: { eleves: { id: string; nom: string }[]; /** Ce qui est déjà enregistré ; un élève absent de la liste est présent. */ marques: Record<string, Marque> }) {
  const t = useTranslations("absences");
  const [etat, setEtat] = useState<Record<string, Marque>>(marques);
  const de = (id: string): Marque => etat[id] ?? "PRESENT";
  const absents = eleves.filter((e) => de(e.id) === "ABSENCE").length;
  const retards = eleves.filter((e) => de(e.id) === "RETARD").length;

  return (
    <div className="flex flex-col">
      <div className="max-h-[70vh] overflow-auto border border-space-border">
        <table className="w-full border-collapse text-sm text-ink-primary">
          <thead className="sticky top-0 z-10">
            <tr>
              <th scope="col" className="border-b border-e border-space-border bg-space-surface px-3 py-2 text-center font-bold">{t("appel.nEleves", { n: eleves.length })}</th>
              {COLONNES.map((c) => (
                <th key={c.valeur} scope="col" className="w-16 border-b border-e border-space-border bg-space-surface px-1 py-2 sm:w-24 sm:px-2 text-center font-bold text-vert last:border-e-0">{t(c.cle)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {eleves.map((e) => (
              <tr key={e.id} role="radiogroup" aria-label={e.nom}>
                <th scope="row" className="border-b border-e border-space-border bg-space-surface2 px-3 py-0 text-start font-medium" dir="auto">{e.nom}</th>
                {COLONNES.map((c) => (
                  <td key={c.valeur} className={`border-b border-e border-space-border p-0 last:border-e-0 ${de(e.id) === c.valeur ? c.coche : "bg-space-surface"}`}>
                    <label className="flex h-10 cursor-pointer items-center justify-center">
                      <input type="radio" name={`eleve-${e.id}`} value={c.valeur} checked={de(e.id) === c.valeur} onChange={() => setEtat((avant) => ({ ...avant, [e.id]: c.valeur }))} aria-label={t(c.cle)} className={`h-4 w-4 ${c.point}`} />
                    </label>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p role="status" className="flex flex-wrap gap-x-4 gap-y-1 border border-t-0 border-space-border bg-space-surface2 px-3 py-2 text-sm text-ink-primary">
        <strong>{t("appel.presentsDansLaSalle", { n: eleves.length - absents })}</strong>
        <span className="text-ink-secondary">{t("appel.resume", { absents, retards })}</span>
      </p>
    </div>
  );
}
