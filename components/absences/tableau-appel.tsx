"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Cake } from "lucide-react";
import { LONGUEUR_MAX_REMARQUE, MINUTES_RETARD_MAX, type TypeRemarque } from "@/lib/absences-regles";

type Marque = "PRESENT" | "ABSENCE" | "RETARD";
export type EleveDeLaFeuille = { id: string; nom: string; delegue: boolean; anniversaire: boolean };
/** Ce qui est déjà enregistré pour un élève ; sans ligne, il est présent et n'a aucune remarque. */
export type SaisieAppel = { marque?: Exclude<Marque, "PRESENT">; minutes?: number | null; remarques?: Partial<Record<TypeRemarque, string>> };

const COLONNES = [
  { valeur: "PRESENT", cle: "present", coche: "bg-succes-fond", point: "accent-emerald-600" },
  { valeur: "ABSENCE", cle: "absent", coche: "bg-erreur-fond", point: "accent-red-600" },
  { valeur: "RETARD", cle: "retard", coche: "bg-attention-fond", point: "accent-amber-600" },
] as const;
// Classes écrites en entier : Tailwind ne garde que celles qu'il lit dans le code.
const COCHEES = [
  { type: "PUNITION", cle: "punition", coche: "has-[:checked]:bg-erreur-fond", point: "accent-red-600" },
  { type: "EXCLUSION", cle: "exclusion", coche: "has-[:checked]:bg-erreur-fond", point: "accent-red-600" },
  { type: "DISPENSE", cle: "dispense", coche: "has-[:checked]:bg-attention-fond", point: "accent-amber-600" },
] as const;
const ECRITES = [
  { type: "OBSERVATION", cle: "observation" },
  { type: "ENCOURAGEMENT", cle: "encouragement" },
] as const;

const TETE = "border-b border-e border-space-border bg-space-surface px-2 py-2 text-center font-bold text-vert last:border-e-0";
const CELLULE = "border-b border-e border-space-border p-0 last:border-e-0";

/**
 * Feuille d'appel en tableau, sur le modèle de Pronote : un élève par ligne ;
 * présent, absent ou en retard (avec les minutes) ; punition, exclusion et
 * dispense à cocher ; observation et encouragement à écrire. Le délégué et
 * l'élève dont c'est l'anniversaire sont signalés devant leur nom. Le pied
 * compte les élèves présents dans la salle au fil de la saisie. Les champs
 * portent les noms attendus par l'action d'enregistrement (`eleve-<id>`,
 * `minutes-<id>`, `punition-<id>`…).
 */
export function TableauAppel({ eleves, saisie }: { eleves: EleveDeLaFeuille[]; saisie: Record<string, SaisieAppel> }) {
  const t = useTranslations("absences");
  const [etat, setEtat] = useState<Record<string, Marque>>(() => Object.fromEntries(Object.entries(saisie).flatMap(([id, s]) => (s.marque ? [[id, s.marque]] : []))));
  const de = (id: string): Marque => etat[id] ?? "PRESENT";
  const absents = eleves.filter((e) => de(e.id) === "ABSENCE").length;
  const retards = eleves.filter((e) => de(e.id) === "RETARD").length;

  return (
    <div className="flex flex-col">
      <div className="max-h-[70vh] overflow-auto border border-space-border">
        <table className="w-full min-w-[58rem] border-collapse text-sm text-ink-primary">
          <thead className="sticky top-0 z-20">
            <tr>
              <th scope="col" className={`${TETE} sticky start-0 z-10 text-ink-primary`}>{t("appel.nEleves", { n: eleves.length })}</th>
              {COLONNES.map((c) => (
                <th key={c.valeur} scope="col" className={`${TETE} ${c.valeur === "RETARD" ? "w-32" : "w-20"}`}>{t(c.cle)}</th>
              ))}
              {COCHEES.map((c) => (
                <th key={c.type} scope="col" className={`${TETE} w-24`}>{t(`appel.${c.cle}`)}</th>
              ))}
              {ECRITES.map((c) => (
                <th key={c.type} scope="col" className={`${TETE} min-w-[9rem]`}>{t(`appel.${c.cle}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {eleves.map((e) => (
              <tr key={e.id} role="radiogroup" aria-label={e.nom}>
                <th scope="row" className="sticky start-0 z-10 border-b border-e border-space-border bg-space-surface2 px-3 py-0 text-start font-medium">
                  <span className="flex items-center gap-1.5">
                    {e.delegue && <span title={t("appel.delegue")} className="shrink-0 rounded bg-vert px-1 py-0.5 text-[10px] font-bold leading-none text-accent-fg">{t("appel.delegueCourt")}<span className="sr-only"> ({t("appel.delegue")})</span></span>}
                    {e.anniversaire && <span title={t("appel.anniversaire")} className="shrink-0 text-pink-600"><Cake className="h-4 w-4" aria-hidden /><span className="sr-only">{t("appel.anniversaire")}</span></span>}
                    <span dir="auto" className="whitespace-nowrap">{e.nom}</span>
                  </span>
                </th>
                {COLONNES.map((c) => (
                  <td key={c.valeur} className={`${CELLULE} ${de(e.id) === c.valeur ? c.coche : "bg-space-surface"}`}>
                    <span className="flex h-10 items-center justify-center gap-1.5">
                      <label className="flex h-full flex-1 cursor-pointer items-center justify-center">
                        <input type="radio" name={`eleve-${e.id}`} value={c.valeur} checked={de(e.id) === c.valeur} onChange={() => setEtat((avant) => ({ ...avant, [e.id]: c.valeur }))} aria-label={t(c.cle)} className={`h-4 w-4 ${c.point}`} />
                      </label>
                      {c.valeur === "RETARD" && de(e.id) === "RETARD" && (
                        <span className="flex items-center gap-1 pe-1.5 text-xs text-ink-secondary">
                          <input type="number" name={`minutes-${e.id}`} min={1} max={MINUTES_RETARD_MAX} inputMode="numeric" defaultValue={saisie[e.id]?.minutes ?? ""} aria-label={t("appel.minutes")} title={t("appel.minutes")} dir="ltr" className="h-7 w-14 rounded border border-space-border bg-space-surface px-1 text-center text-sm text-ink-primary" />
                          {t("appel.min")}
                        </span>
                      )}
                    </span>
                  </td>
                ))}
                {COCHEES.map((c) => (
                  <td key={c.type} className={`${CELLULE} bg-space-surface ${c.coche}`}>
                    <label className="flex h-10 cursor-pointer items-center justify-center">
                      <input type="checkbox" name={`${c.cle}-${e.id}`} value="1" defaultChecked={saisie[e.id]?.remarques?.[c.type] !== undefined} aria-label={t(`appel.${c.cle}`)} className={`h-4 w-4 ${c.point}`} />
                    </label>
                  </td>
                ))}
                {ECRITES.map((c) => (
                  <td key={c.type} className={`${CELLULE} bg-space-surface`}>
                    <input type="text" name={`${c.cle}-${e.id}`} maxLength={LONGUEUR_MAX_REMARQUE} defaultValue={saisie[e.id]?.remarques?.[c.type] ?? ""} aria-label={t(`appel.${c.cle}`)} dir="auto" className="h-10 w-full bg-transparent px-2 text-sm text-ink-primary focus:bg-sauge focus:outline-none" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p role="status" className="flex flex-wrap gap-x-4 gap-y-1 border border-t-0 border-space-border bg-space-surface2 px-3 py-2 text-sm text-ink-primary">
        <strong>{t("appel.presentsDansLaSalle", { n: eleves.length - absents })}</strong>
        <span className="text-ink-secondary">{t("appel.nEleves", { n: eleves.length })} · {t("appel.resume", { absents, retards })}</span>
      </p>
    </div>
  );
}
