"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import type { Semaine } from "@/lib/calendrier-regles";

const ISO = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Barre des semaines de l'année scolaire, à la manière de Pronote : un numéro
 * par semaine, les mois dessous ; une semaine sans cours (vacances) porte « F »
 * sur fond hachuré. La semaine affichée est en vert foncé, celle du jour
 * soulignée. Avec `adresse`, chaque semaine est un lien ; la barre défile
 * seule jusqu'à la semaine affichée.
 */
export function BarreSemaines({ semaines, langue, selection, aujourdHui, adresse }: {
  semaines: Semaine[];
  langue: string;
  selection?: Date;
  aujourdHui?: Date;
  /** Adresse d'une semaine, d'après son lundi (« AAAA-MM-JJ »). */
  adresse?: string;
}) {
  const choisie = useRef<HTMLLIElement>(null);
  useEffect(() => {
    choisie.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [selection]);

  const lundiDuJour = aujourdHui ? ISO(new Date(aujourdHui.getTime() - ((aujourdHui.getUTCDay() || 7) - 1) * 86_400_000)) : null;
  const nomDuMois = (mois: number) => new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, mois - 1, 1)));
  // Mois : une étiquette par suite de semaines du même mois.
  const mois: { mois: number; nombre: number }[] = [];
  for (const s of semaines) {
    if (mois.at(-1)?.mois === s.mois) mois.at(-1)!.nombre++;
    else mois.push({ mois: s.mois, nombre: 1 });
  }

  return (
    <nav aria-label="Semaines" className="card animate-fade-in-up overflow-x-auto p-2" dir="ltr">
      <ol className="flex w-max gap-px">
        {semaines.map((s) => {
          const iso = ISO(s.lundi);
          const choisi = selection && iso === ISO(selection);
          const duJour = iso === lundiDuJour;
          const classes = `flex h-8 w-8 items-center justify-center rounded text-xs font-bold tabular-nums ${
            choisi ? "bg-vert text-accent-fg" : s.sansCours ? "bg-space-surface2 text-ink-muted" : "bg-space-surface2/60 text-ink-primary hover:bg-sauge"
          } ${duJour && !choisi ? "underline decoration-2 underline-offset-2" : ""}`;
          const contenu = s.sansCours ? "F" : s.numero;
          return (
            <li key={iso} ref={choisi ? choisie : undefined} title={`${s.numero} · ${iso}`}>
              {adresse ? (
                <Link href={`${adresse}${adresse.includes("?") ? "&" : "?"}semaine=${iso}`} aria-current={choisi ? "date" : undefined} className={classes} style={s.sansCours && !choisi ? HACHURES : undefined}>
                  {contenu}
                </Link>
              ) : (
                <span className={classes} style={s.sansCours ? HACHURES : undefined}>{contenu}</span>
              )}
            </li>
          );
        })}
      </ol>
      <ol className="mt-1 flex w-max gap-px" aria-hidden>
        {mois.map((m, i) => (
          <li key={`${m.mois}-${i}`} style={{ width: `calc(${m.nombre} * 2rem + ${m.nombre - 1}px)` }} className="truncate border-t-2 border-space-border pt-0.5 text-center text-[11px] font-semibold text-ink-secondary" dir="auto">
            {nomDuMois(m.mois)}
          </li>
        ))}
      </ol>
    </nav>
  );
}

const HACHURES = { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 4px, rgb(var(--space-border)) 4px 5px)" };
