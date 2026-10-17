"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { RoleCartabo } from "@/lib/roles";
import { marquerGuideVuAction } from "@/app/(espace)/guide-actions";

/** Clé locale : le guide déjà vu (ou passé) par ce compte, sur cet appareil (sert aussi aux comptes de démonstration, qui n'écrivent rien en base). */
const CLE_VU = (userId: string) => `cartabo-guide-vu:${userId}`;
/** Événement qui relance le guide (menu du compte, « Revoir le guide »). */
export const EVENEMENT_GUIDE = "cartabo-guide";

type Etape = { cle: string; /** Zone à éclairer : élément `[data-guide="…"]` visible ; sans cible, la bulle est au centre. */ cible?: string };

const ETAPES: Etape[] = [
  { cle: "bienvenue" },
  { cle: "menu", cible: "menu" },
  { cle: "disposition", cible: "disposition" },
  { cle: "cloche", cible: "cloche" },
  { cle: "compte", cible: "compte" },
  { cle: "role" },
  { cle: "fin" },
];

/** Le premier élément visible portant cette cible (ordinateur ou téléphone). */
function trouver(cible: string): HTMLElement | null {
  const elements = Array.from(document.querySelectorAll<HTMLElement>(`[data-guide="${cible}"]`));
  return elements.find((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden") ?? null;
}

/**
 * Guide pas à pas de la première connexion : chaque étape éclaire une zone de
 * l'écran (menu, disposition du menu, notifications, compte) et l'explique
 * dans une bulle, puis une étape propre au rôle. Une étape dont la zone
 * n'existe pas (téléphone, menu latéral…) est sautée. Il s'ouvre une seule
 * fois par compte, tous appareils confondus (`dejaVu`, lu en base) ;
 * « Revoir le guide » le relance.
 */
export function GuideDemarrage({ userId, role, prenom, dejaVu }: { userId: string; role: RoleCartabo; prenom: string; dejaVu: boolean }) {
  const t = useTranslations("guide");
  const [rang, setRang] = useState<number | null>(null);
  const [cadre, setCadre] = useState<DOMRect | null>(null);

  // Première connexion sur cet appareil : le guide s'ouvre une fois la page posée.
  useEffect(() => {
    let vuIci = false;
    try {
      vuIci = !!localStorage.getItem(CLE_VU(userId));
    } catch {
      // Stockage indisponible (navigation privée) : seule la base décide.
    }
    // Vu sur cet appareil avant que la base ne s'en souvienne : on l'y note, sans rouvrir le guide.
    if (vuIci && !dejaVu) void marquerGuideVuAction().catch(() => {});
    const minuteur = vuIci || dejaVu ? null : window.setTimeout(() => setRang(0), 900);
    const relancer = () => setRang(0);
    window.addEventListener(EVENEMENT_GUIDE, relancer);
    return () => {
      if (minuteur) window.clearTimeout(minuteur);
      window.removeEventListener(EVENEMENT_GUIDE, relancer);
    };
  }, [userId, dejaVu]);

  // Étapes disponibles sur cet écran : celles sans cible, et celles dont la zone est visible.
  const disponibles = useCallback(() => ETAPES.filter((e) => !e.cible || trouver(e.cible)), []);

  const fermer = useCallback(() => {
    setRang(null);
    try {
      localStorage.setItem(CLE_VU(userId), new Date().toISOString());
    } catch {
      // Sans stockage, la base s'en souvient quand même.
    }
    void marquerGuideVuAction().catch(() => {});
  }, [userId]);

  const etapes = rang === null ? [] : disponibles();
  const etape = rang === null ? null : etapes[Math.min(rang, etapes.length - 1)];

  // Position de la zone éclairée, suivie au défilement et au redimensionnement.
  useLayoutEffect(() => {
    if (!etape?.cible) {
      setCadre(null);
      return;
    }
    const element = trouver(etape.cible);
    element?.scrollIntoView({ block: "nearest", inline: "nearest" });
    const mesurer = () => setCadre(trouver(etape.cible!)?.getBoundingClientRect() ?? null);
    mesurer();
    window.addEventListener("resize", mesurer);
    window.addEventListener("scroll", mesurer, true);
    return () => {
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", mesurer, true);
    };
  }, [etape]);

  // Clavier : Échap ferme, flèches pour avancer ou reculer.
  useEffect(() => {
    if (rang === null) return;
    const touche = (e: KeyboardEvent) => {
      if (e.key === "Escape") fermer();
      if (e.key === "ArrowRight") setRang((r) => (r === null ? r : Math.min(r + 1, etapes.length - 1)));
      if (e.key === "ArrowLeft") setRang((r) => (r === null ? r : Math.max(r - 1, 0)));
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [rang, etapes.length, fermer]);

  if (rang === null || !etape) return null;
  const position = Math.min(rang, etapes.length - 1);
  const derniere = position === etapes.length - 1;
  const marge = 8;

  // Bulle : sous la zone si elle est en haut de l'écran, au-dessus sinon ; au centre sans zone.
  const largeur = Math.min(360, window.innerWidth - 32);
  const bulle: React.CSSProperties = cadre
    ? {
        left: Math.max(16, Math.min(cadre.left + cadre.width / 2 - largeur / 2, window.innerWidth - largeur - 16)),
        ...(cadre.top < window.innerHeight / 2 ? { top: cadre.bottom + marge + 10 } : { bottom: window.innerHeight - cadre.top + marge + 10 }),
        width: largeur,
      }
    : { width: largeur };

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-labelledby="guide-titre">
      {/* Voile : sombre partout, sauf sur la zone éclairée (un trou fait d'une ombre immense). */}
      {cadre ? (
        <div
          aria-hidden
          className="guide-projecteur pointer-events-none fixed rounded-xl"
          style={{ left: cadre.left - marge, top: cadre.top - marge, width: cadre.width + 2 * marge, height: cadre.height + 2 * marge }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-encre/60" />
      )}
      <div className="fixed inset-0" onClick={fermer} />
      {/* Sans zone éclairée, la bulle est centrée par un conteneur (son animation d'apparition utilise « transform »). */}
      <div className={cadre ? "contents" : "pointer-events-none fixed inset-0 flex items-center justify-center p-4"}>
      <div style={bulle} className={`guide-bulle pointer-events-auto flex flex-col gap-3 rounded-2xl border border-space-border bg-space-surface p-5 shadow-flottante ${cadre ? "fixed" : "relative"}`}>
        <p className="text-xs font-bold uppercase tracking-widest text-ink-muted">{t("etape", { n: position + 1, total: etapes.length })}</p>
        <h2 id="guide-titre" className="font-heading text-lg font-extrabold leading-tight text-ink-primary">
          {etape.cle === "role" ? t(`roles.${role}.titre`) : t(`etapes.${etape.cle}.titre`, { prenom })}
        </h2>
        <p className="text-sm leading-relaxed text-ink-secondary">{etape.cle === "role" ? t(`roles.${role}.texte`) : t(`etapes.${etape.cle}.texte`)}</p>
        <div className="flex items-center gap-2 pt-1">
          <button type="button" onClick={fermer} className="btn-ghost text-sm">{t("passer")}</button>
          <span className="ms-auto flex gap-2">
            {position > 0 && <button type="button" onClick={() => setRang(position - 1)} className="btn-secondary">{t("precedent")}</button>}
            <button type="button" autoFocus onClick={() => (derniere ? fermer() : setRang(position + 1))} className="btn-primary">
              {derniere ? t("terminer") : t("suivant")}
            </button>
          </span>
        </div>
      </div>
      </div>
    </div>
  );
}
