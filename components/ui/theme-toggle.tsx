"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Moon, Sun } from "lucide-react";

/** Clé du choix jour/nuit dans le navigateur (lue aussi par le script du layout des espaces). */
export const CLE_THEME = "cartabo-theme";

/**
 * Thème nuit d'un espace : lit le choix gardé dans le navigateur, pose la
 * classe « dark » sur <html> et la retire quand on quitte l'espace (les pages
 * publiques restent en thème clair). Sans effet si `actif` est faux.
 */
export function useThemeNuit(actif: boolean): [boolean, () => void] {
  const [sombre, setSombre] = useState(false);

  useEffect(() => {
    if (!actif) return;
    let choisi = false;
    try {
      choisi = localStorage.getItem(CLE_THEME) === "dark";
    } catch {}
    document.documentElement.classList.toggle("dark", choisi);
    setSombre(choisi);
    return () => document.documentElement.classList.remove("dark");
  }, [actif]);

  function basculer() {
    const prochain = !sombre;
    document.documentElement.classList.toggle("dark", prochain);
    try {
      localStorage.setItem(CLE_THEME, prochain ? "dark" : "light");
    } catch {
      // Navigation privée : le choix ne sera pas gardé d'une visite à l'autre.
    }
    setSombre(prochain);
  }
  return [sombre, basculer];
}

/**
 * Bascule jour/nuit des espaces de l'élève et de l'enseignant : un petit
 * interrupteur (ciel ou nuit étoilée, soleil ou lune qui glisse), repris de
 * Nadtech. L'état vient de `useThemeNuit`, appelé une seule fois par la coquille.
 */
export function ThemeToggle({ sombre, onBasculer, className = "" }: { sombre: boolean; onBasculer: () => void; className?: string }) {
  const t = useTranslations("theme");
  return (
    <button type="button" onClick={onBasculer} aria-pressed={sombre} aria-label={t(sombre ? "versClair" : "versSombre")} title={t(sombre ? "clair" : "sombre")} dir="ltr" className={`theme-switch ${sombre ? "theme-switch-night" : ""} ${className}`}>
      <span className="theme-switch-stars" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="theme-switch-knob" aria-hidden="true">
        {sombre ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
      </span>
    </button>
  );
}
