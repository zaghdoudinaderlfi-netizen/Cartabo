"use client";

import { useEffect, useRef } from "react";

/* Paramètres de la maquette (public/GlassEffect Login Form/Galaxy Animation),
   avec les couleurs de la palette arcade : cœur magenta (NSI), bras cyan (SNT). */
const BRANCHES = 3;
const RAYON = 2.15;
const SPIN = 3;
const ALEA = 5;
const ALEA_PUISSANCE = 4;
const COULEUR_COEUR = "#ff5da2";
const COULEUR_BRAS = "#3dd6f5";
const POINTS_BUREAU = 100_000;
const POINTS_MOBILE = 30_000;

/**
 * Galaxie spirale en fond du héros de la page d'accueil (WebGL, three.js),
 * adaptée d'une maquette fournie par l'utilisateur. Purement décorative :
 * pas de contrôle à la souris (la maquette avait OrbitControls, qui aurait
 * capturé le défilement), canvas transparent posé derrière le contenu.
 *
 * three.js est chargé à la demande (import dynamique) pour ne pas alourdir
 * le premier affichage ; l'animation se met en pause hors écran ou onglet
 * masqué, et reste figée si l'utilisateur demande moins d'animations.
 */
export function Galaxie({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const hote = canvas?.parentElement;
    if (!canvas || !hote) return;

    let annule = false;
    let nettoyer = () => {};

    import("three")
      .then((THREE) => {
        if (annule) return;

        const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 100);

        const nombre = window.innerWidth < 768 ? POINTS_MOBILE : POINTS_BUREAU;
        const positions = new Float32Array(nombre * 3);
        const couleurs = new Float32Array(nombre * 3);
        const coeur = new THREE.Color(COULEUR_COEUR);
        const bras = new THREE.Color(COULEUR_BRAS);
        const melange = new THREE.Color();
        const ecart = () =>
          Math.pow(Math.random(), ALEA_PUISSANCE) * (Math.random() < 0.5 ? 1 : -1);

        for (let i = 0; i < nombre; i++) {
          const i3 = i * 3;
          const rayon = Math.pow(Math.random() * ALEA, Math.random() * RAYON);
          const angle = ((i % BRANCHES) / BRANCHES) * Math.PI * 2 + rayon * SPIN;

          positions[i3] = Math.cos(angle) * rayon + ecart();
          positions[i3 + 1] = ecart();
          positions[i3 + 2] = Math.sin(angle) * rayon + ecart();

          melange.copy(coeur).lerp(bras, Math.min(1, (Math.random() * rayon) / RAYON));
          couleurs[i3] = melange.r;
          couleurs[i3 + 1] = melange.g;
          couleurs[i3 + 2] = melange.b;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute("color", new THREE.BufferAttribute(couleurs, 3));
        const material = new THREE.PointsMaterial({
          size: 0.01,
          sizeAttenuation: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexColors: true,
        });
        scene.add(new THREE.Points(geometry, material));

        // Caméra en orbite lente au-dessus du disque, comme dans la maquette.
        const rendre = (secondes: number) => {
          camera.position.set(Math.cos(secondes * 0.05), 3, Math.sin(secondes * 0.05));
          camera.lookAt(0, 0, 0);
          renderer.render(scene, camera);
        };

        const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        let visible = true;
        let raf = 0;
        // Temps d'animation cumulé (et non l'horloge) : pas de saut à la reprise.
        let ecoule = 0;
        let dernier = 0;

        const boucle = (maintenant: number) => {
          ecoule += (maintenant - dernier) / 1000;
          dernier = maintenant;
          rendre(ecoule);
          raf = requestAnimationFrame(boucle);
        };
        const reglerLecture = () => {
          cancelAnimationFrame(raf);
          if (reduit || !visible || document.hidden) return;
          dernier = performance.now();
          raf = requestAnimationFrame(boucle);
        };

        const redimensionner = () => {
          const { clientWidth: l, clientHeight: h } = hote;
          if (!l || !h) return;
          renderer.setSize(l, h, false);
          camera.aspect = l / h;
          camera.updateProjectionMatrix();
          rendre(ecoule);
        };

        const tailles = new ResizeObserver(redimensionner);
        tailles.observe(hote);
        const vue = new IntersectionObserver(([e]) => {
          visible = e.isIntersecting;
          reglerLecture();
        });
        vue.observe(hote);
        document.addEventListener("visibilitychange", reglerLecture);

        redimensionner();
        reglerLecture();

        nettoyer = () => {
          cancelAnimationFrame(raf);
          tailles.disconnect();
          vue.disconnect();
          document.removeEventListener("visibilitychange", reglerLecture);
          geometry.dispose();
          material.dispose();
          renderer.dispose();
        };
      })
      .catch(() => {
        // WebGL indisponible ou chargement échoué : le héros garde simplement
        // son fond dégradé, sans galaxie.
      });

    return () => {
      annule = true;
      nettoyer();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
