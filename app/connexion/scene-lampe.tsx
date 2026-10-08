"use client";

import { useEffect, useRef, useState } from "react";

const NB_LUCIOLES = 18;
// Couleurs arcade (Technologie, SNT, NSI) — voir --arcade-* dans globals.css.
const COULEURS_LUCIOLES = ["255 177 61", "61 214 245", "255 93 162"];
// Sans geste de l'élève, la lampe s'allume seule : la page de connexion ne
// doit jamais rester bloquée derrière l'animation.
const DELAI_ALLUMAGE_AUTO_MS = 2500;
const SEUIL_TIRAGE_PX = 30;
const LONGUEUR_FICELLE = 80;

const alea = (min: number, max: number) => Math.random() * (max - min) + min;

function creerLucioles(): React.CSSProperties[] {
  return Array.from({ length: NB_LUCIOLES }, () => {
    const taille = alea(3, 7);
    const style: Record<string, string> = {
      width: `${taille}px`,
      height: `${taille}px`,
      "--couleur": COULEURS_LUCIOLES[Math.floor(Math.random() * COULEURS_LUCIOLES.length)],
      "--duree": `${alea(35, 65)}s`,
      "--delai": `${alea(0, 3)}s`,
    };
    for (let n = 1; n <= 5; n++) {
      style[`--x${n}`] = `${alea(0, 100)}vw`;
      style[`--y${n}`] = `${alea(0, 100)}vh`;
    }
    return style as React.CSSProperties;
  });
}

/**
 * Décor « lampe » de la page de connexion, adapté d'une maquette fournie par
 * l'utilisateur (public/Animated Lamp Login) : pièce sombre, lampe qu'on
 * allume en tirant sur la ficelle, lucioles, et carte de connexion qui
 * n'apparaît qu'une fois la lumière allumée. Couleurs reprises de la palette
 * du site (lumière ambre, lucioles ambre/cyan/magenta).
 *
 * La pièce est toujours sombre, quel que soit le thème choisi : la classe
 * `dark` posée sur <main> rejoue les variables de couleur pour tout le décor
 * et la carte (même principe que la fenêtre arcade de la page d'accueil).
 */
export function SceneLampe({ children }: { children: React.ReactNode }) {
  const [allumee, setAllumee] = useState(false);
  const [lucioles, setLucioles] = useState<React.CSSProperties[]>([]);
  const poigneeRef = useRef<HTMLButtonElement>(null);
  const ficelleRef = useRef<SVGPathElement>(null);
  const touchee = useRef(false);
  const tirage = useRef<{ x0: number; y0: number; dx: number; dy: number; bouge: boolean } | null>(null);

  function regler(on: boolean) {
    touchee.current = true;
    setAllumee(on);
    setLucioles(on ? creerLucioles() : []);
  }

  useEffect(() => {
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const minuteur = setTimeout(
      () => {
        if (!touchee.current) regler(true);
      },
      reduit ? 0 : DELAI_ALLUMAGE_AUTO_MS,
    );
    return () => clearTimeout(minuteur);
  }, []);

  // Position de la poignée et de la ficelle : écrite directement dans le DOM
  // pendant le glissement (pas de rendu React à chaque mouvement de souris).
  function placer(x: number, y: number) {
    if (poigneeRef.current) poigneeRef.current.style.transform = `translate(${x}px, ${y}px)`;
    ficelleRef.current?.setAttribute("d", `M 0 0 L ${x} ${LONGUEUR_FICELLE + y}`);
  }

  function debutTirage(e: React.PointerEvent<HTMLButtonElement>) {
    tirage.current = { x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, bouge: false };
    e.currentTarget.classList.add("lampe-poignee-tiree");
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function mouvementTirage(e: React.PointerEvent<HTMLButtonElement>) {
    const t = tirage.current;
    if (!t) return;
    t.dx = Math.max(-35, Math.min(35, (e.clientX - t.x0) * 0.3));
    t.dy = Math.min(180, Math.max(0, e.clientY - t.y0) * 0.6);
    if (Math.abs(e.clientX - t.x0) > 4 || Math.abs(e.clientY - t.y0) > 4) t.bouge = true;
    placer(t.dx, t.dy);
  }

  function finTirage(e: React.PointerEvent<HTMLButtonElement>) {
    const t = tirage.current;
    if (!t) return;
    tirage.current = null;
    e.currentTarget.classList.remove("lampe-poignee-tiree");
    placer(0, 0);
    // Un simple appui (sans glisser) bascule aussi la lampe : plus tolérant
    // que la maquette, qui exigeait de tirer franchement.
    if (e.type === "pointerup" && (t.dy > SEUIL_TIRAGE_PX || !t.bouge)) regler(!allumee);
  }

  return (
    <main className={`dark lampe-piece ${allumee ? "lampe-on" : ""}`}>
      <div aria-hidden className="lampe-halo" />
      <div aria-hidden className="lampe-lucioles">
        {lucioles.map((style, i) => (
          <span key={i} style={style} />
        ))}
      </div>

      <section className="lampe-cote">
        <div className="lampe-bloc">
          <div className="lampe-lueur" />
          <div className="lampe-tete" />
          <div className="lampe-faisceau" />
          <div className="lampe-pied" />
          <div className="lampe-socle" />
          <div className="lampe-table" />
          <svg className="lampe-ficelle" aria-hidden>
            <path ref={ficelleRef} d={`M 0 0 L 0 ${LONGUEUR_FICELLE}`} />
          </svg>
          <button
            ref={poigneeRef}
            type="button"
            className="lampe-poignee"
            aria-pressed={allumee}
            aria-label={allumee ? "Éteindre la lampe" : "Allumer la lampe pour afficher la connexion"}
            onPointerDown={debutTirage}
            onPointerMove={mouvementTirage}
            onPointerUp={finTirage}
            onPointerCancel={finTirage}
            // Clavier uniquement (detail = 0) : les clics souris/tactiles sont
            // déjà traités par finTirage.
            onClick={(e) => {
              if (e.detail === 0) regler(!allumee);
            }}
          />
        </div>
        <p aria-hidden className="lampe-invite">
          Tire sur la ficelle pour allumer 💡
        </p>
      </section>

      <section className="lampe-formulaire" inert={!allumee}>
        <div className="lampe-carte">{children}</div>
      </section>
    </main>
  );
}
