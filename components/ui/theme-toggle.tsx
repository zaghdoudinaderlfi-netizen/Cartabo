"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Moon, Sun } from "lucide-react";

/**
 * Bouton de bascule thème clair / sombre, sous forme d'un petit interrupteur
 * jour/nuit animé (piste qui change de couleur, étoiles qui scintillent la
 * nuit, pastille soleil/lune qui glisse) — adapté d'une maquette plein écran
 * fournie par l'utilisateur (voir animation/Day-Night-Toggle-main) au format
 * compact d'une barre de navigation.
 *
 * Le choix est mémorisé dans localStorage et appliqué via la classe "dark"
 * sur <html> (cf. script d'initialisation dans app/layout.tsx, qui évite le
 * flash au chargement).
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const t = useTranslations("theme");
  const [sombre, setSombre] = useState(true);

  useEffect(() => {
    setSombre(document.documentElement.classList.contains("dark"));
  }, []);

  function basculer() {
    const prochain = !sombre;
    document.documentElement.classList.toggle("dark", prochain);
    try {
      localStorage.setItem("theme", prochain ? "dark" : "light");
    } catch {
      // localStorage indisponible (navigation privée) : le choix ne sera
      // simplement pas mémorisé entre les sessions.
    }
    setSombre(prochain);
  }

  return (
    <button
      type="button"
      onClick={basculer}
      aria-pressed={sombre}
      aria-label={sombre ? t("versClair") : t("versSombre")}
      title={sombre ? t("clair") : t("sombre")}
      dir="ltr"
      className={`theme-switch ${sombre ? "theme-switch-night" : ""} ${className}`}
    >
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
