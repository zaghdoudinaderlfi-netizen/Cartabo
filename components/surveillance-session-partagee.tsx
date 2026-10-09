"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { AVERTISSEMENT_MS, CLE_ACTIVITE_PARTAGE, INACTIVITE_PARTAGE_MS } from "@/lib/appareil";

const EVENEMENTS = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart", "input"];
const INTERVALLE_SIGNAL_MS = 60 * 1000;

function noterActivitePartagee(instant: number) {
  try {
    localStorage.setItem(CLE_ACTIVITE_PARTAGE, String(instant));
  } catch {}
}

function lireActivitePartagee(): number {
  try {
    return Number(localStorage.getItem(CLE_ACTIVITE_PARTAGE)) || 0;
  } catch {
    return 0;
  }
}

// Ne fait rien sur un appareil personnel. Sur un PC partagé : déconnecte après
// 20 min sans action, avec un compte à rebours sous 2 min.
export function SurveillanceSessionPartagee() {
  const t = useTranslations("sessionPartagee");
  const { data: session, update } = useSession();
  const partage = session?.user?.appareil === "PARTAGE";
  const derniereAction = useRef(Date.now());
  const dernierSignal = useRef(Date.now());
  const [restant, setRestant] = useState<number | null>(null);

  const signaler = useCallback(() => {
    dernierSignal.current = Date.now();
    void update({ activite: true });
  }, [update]);

  const toujoursLa = useCallback(() => {
    derniereAction.current = Date.now();
    noterActivitePartagee(derniereAction.current);
    setRestant(null);
    signaler();
  }, [signaler]);

  useEffect(() => {
    if (!partage) return;
    derniereAction.current = Date.now();
    noterActivitePartagee(derniereAction.current);

    function surActivite() {
      derniereAction.current = Date.now();
      noterActivitePartagee(derniereAction.current);
      if (Date.now() - dernierSignal.current > INTERVALLE_SIGNAL_MS) signaler();
    }
    EVENEMENTS.forEach((e) => window.addEventListener(e, surActivite, { passive: true }));
    // Activité dans un cours affiché en iframe : ses événements ne remontent pas
    // jusqu'ici, la page de cours nous prévient par message.
    function surMessage(e: MessageEvent) {
      if (e.origin === window.location.origin && e.data?.lfiActivite === true) surActivite();
    }
    window.addEventListener("message", surMessage);

    const minuteur = setInterval(() => {
      // L'élève a peut-être agi dans un autre onglet (cours, TP…) : c'est la
      // plus récente action, tous onglets confondus, qui compte.
      derniereAction.current = Math.max(derniereAction.current, lireActivitePartagee());
      const reste = INACTIVITE_PARTAGE_MS - (Date.now() - derniereAction.current);
      if (reste <= 0) {
        void signOut({ callbackUrl: "/connexion" });
      } else {
        setRestant(reste <= AVERTISSEMENT_MS ? reste : null);
      }
    }, 1000);

    return () => {
      EVENEMENTS.forEach((e) => window.removeEventListener(e, surActivite));
      window.removeEventListener("message", surMessage);
      clearInterval(minuteur);
    };
  }, [partage, signaler]);

  if (!partage || restant === null) return null;

  const secondes = Math.ceil(restant / 1000);
  return (
    <div
      role="alertdialog"
      aria-live="polite"
      className="fixed bottom-4 end-4 z-50 flex items-center gap-3 rounded-xl border border-white/15 bg-black/85 px-4 py-3 text-sm text-white shadow-lg"
    >
      <span>
        {t("deconnexion", { temps: `${Math.floor(secondes / 60)}:${String(secondes % 60).padStart(2, "0")}` })}
      </span>
      <button type="button" onClick={toujoursLa} className="btn-secondary">
        {t("toujoursLa")}
      </button>
    </div>
  );
}
