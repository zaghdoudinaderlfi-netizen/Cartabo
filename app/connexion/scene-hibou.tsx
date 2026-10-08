"use client";

import { useRef, useState } from "react";
import { HibouTuteur, type EtatHibou } from "@/components/hibou-tuteur/hibou-tuteur";

// Amplitude du regard (unités du SVG) et longueur de saisie pour laquelle le
// hibou regarde tout à droite.
const REGARD_MAX = 5;
const SAISIE_PLEINE = 28;

/**
 * Décor « hibou » de la page de connexion : la mascotte du site, perchée sur
 * la carte, réagit au formulaire — elle suit la saisie de l'identifiant du
 * regard, se cache les yeux pendant la saisie du mot de passe, et regarde
 * entre ses ailes si l'élève affiche son mot de passe.
 *
 * Remplace la maquette « Animated Login Form » fournie par l'utilisateur, qui
 * n'était qu'un formulaire hébergé chez un tiers (Visme), impossible à relier
 * à la connexion du site ; on en garde l'idée du personnage qui réagit.
 *
 * Le formulaire n'est pas modifié : la scène écoute les événements qui
 * remontent de ses champs (#email, #password).
 */
export function SceneHibou({ children }: { children: React.ReactNode }) {
  const [etat, setEtat] = useState<EtatHibou>("idle");
  const [regard, setRegard] = useState(0);
  const sceneRef = useRef<HTMLDivElement>(null);

  // Relit l'état depuis le DOM, au tour suivant : le focus et le type du champ
  // (bouton « œil ») ne sont à jour qu'après le traitement de l'événement.
  function actualiser() {
    setTimeout(() => {
      const scene = sceneRef.current;
      const actif = document.activeElement;
      if (!scene || !(actif instanceof HTMLElement) || !scene.contains(actif)) {
        setEtat("idle");
        return;
      }
      const motDePasse = scene.querySelector<HTMLInputElement>("#password");
      // Le bouton « œil » prend le focus au clic : on reste en mode mot de passe.
      const surMotDePasse =
        motDePasse !== null && (actif === motDePasse || actif.parentElement === motDePasse.parentElement);
      if (surMotDePasse) {
        setEtat(motDePasse.type === "password" ? "cache" : "coucou");
      } else if (actif instanceof HTMLInputElement && actif.id === "email") {
        const part = Math.min(actif.value.length, SAISIE_PLEINE) / SAISIE_PLEINE;
        setRegard((part - 0.5) * 2 * REGARD_MAX);
        setEtat("suit");
      } else {
        setEtat("idle");
      }
    }, 0);
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-6">
      {/* Halos aux couleurs arcade : donnent de la matière au flou de la carte en verre */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background: [
            "radial-gradient(circle at 18% 22%, rgb(var(--arcade-techno) / 0.22) 0%, transparent 38%)",
            "radial-gradient(circle at 82% 18%, rgb(var(--arcade-nsi) / 0.22) 0%, transparent 40%)",
            "radial-gradient(circle at 50% 95%, rgb(var(--arcade-snt) / 0.22) 0%, transparent 45%)",
          ].join(","),
        }}
      />

      <div
        ref={sceneRef}
        className="flex w-full max-w-sm flex-col items-center"
        onFocus={actualiser}
        onBlur={actualiser}
        onInput={actualiser}
        onClick={actualiser}
        style={{ "--hibou-regard-x": `${regard}px` } as React.CSSProperties}
      >
        {/* Perché sur le bord haut de la carte */}
        <HibouTuteur etat={etat} className="relative z-10 -mb-4 h-32 w-32" />
        {children}
      </div>
    </main>
  );
}
