"use client";

import { useEffect, useRef, useState } from "react";
import { LARGEUR, TEINTES, type Couleur, type Trait } from "@/lib/fiches-interactives-regles";

export type PageDeFeuille = { adresse: string | null; largeur: number; hauteur: number };
/** Largeur d'une page en pixels « logiques » : le document est mis en page à cette largeur, puis réduit ou agrandi d'un bloc pour tenir dans l'écran. */
const LOGIQUE = 800;
const RAPPORT = LOGIQUE / LARGEUR;

/** Position d'un pointeur dans le repère des zones (largeur de page = 1000). `calque` est l'élément rendu par `Feuille` pour la page. */
export function versUnites(e: { clientX: number; clientY: number }, calque: Element): { x: number; y: number } {
  const cadre = calque.getBoundingClientRect();
  const echelle = LARGEUR / cadre.width;
  return { x: (e.clientX - cadre.left) * echelle, y: (e.clientY - cadre.top) * echelle };
}

/**
 * Le document, page par page, toujours mis en page à la même largeur : une zone
 * posée par l'enseignant tombe au même endroit sur le téléphone de l'élève.
 * `calque` rend ce qui se superpose à une page (zones, traits), dans le repère
 * des zones : un élément placé en `left: x, top: y` (pixels) y est à (x, y).
 */
export function Feuille({
  source,
  html,
  pages,
  calque,
  texteImageAbsente,
}: {
  source: string;
  html: string;
  pages: PageDeFeuille[];
  /** `hauteur` : hauteur de la page dans le repère des zones. */
  calque: (page: number, hauteur: number) => React.ReactNode;
  texteImageAbsente: string;
}) {
  const cadre = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(1);
  const [hauteurHtml, setHauteurHtml] = useState(400);
  const contenu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = cadre.current;
    if (!element) return;
    const mesurer = () => setEchelle(element.clientWidth / LOGIQUE);
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(element);
    return () => observateur.disconnect();
  }, []);
  useEffect(() => {
    const element = contenu.current;
    if (!element) return;
    const mesurer = () => setHauteurHtml(element.offsetHeight);
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(element);
    return () => observateur.disconnect();
  }, [html]);

  const feuilles = source === "HTML" ? [{ hauteur: hauteurHtml }] : pages.map((p) => ({ hauteur: Math.round((LOGIQUE * p.hauteur) / p.largeur) }));

  return (
    // Toujours de gauche à droite : le repère des zones ne se retourne pas en arabe (le texte du document garde son propre sens).
    <div ref={cadre} dir="ltr" className="flex w-full flex-col gap-4">
      {feuilles.map((f, i) => (
        <div key={i} className="feuille overflow-hidden rounded-lg border border-space-border bg-white shadow-flottante" style={{ height: f.hauteur * echelle }}>
          <div className="relative" style={{ width: LOGIQUE, height: f.hauteur, transform: `scale(${echelle})`, transformOrigin: "0 0" }}>
            {source === "HTML" ? (
              <div ref={contenu} dir="auto" className="prose-cours feuille-texte px-10 py-8" dangerouslySetInnerHTML={{ __html: html }} />
            ) : pages[i].adresse ? (
              // Image de page : privée, lue par une adresse signée.
              <img src={pages[i].adresse} alt="" draggable={false} width={LOGIQUE} height={f.hauteur} className="block select-none" style={{ width: LOGIQUE, height: f.hauteur }} />
            ) : (
              <p className="p-10 text-sm text-ink-secondary">{texteImageAbsente}</p>
            )}
            <div data-calque={i} className="absolute left-0 top-0" style={{ width: LARGEUR, height: f.hauteur / RAPPORT, transform: `scale(${RAPPORT})`, transformOrigin: "0 0" }}>
              {calque(i, f.hauteur / RAPPORT)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Traits au crayon d'une page (et le trait en cours), dessinés par-dessus le document. Ne capte aucun clic. */
export function Traits({ traits, page, hauteur, enCours }: { traits: Trait[]; page: number; hauteur: number; enCours?: Trait | null }) {
  const tous = enCours && enCours.p === page ? [...traits.filter((t) => t.p === page), enCours] : traits.filter((t) => t.p === page);
  if (tous.length === 0) return null;
  return (
    <svg className="pointer-events-none absolute left-0 top-0" width={LARGEUR} height={hauteur} viewBox={`0 0 ${LARGEUR} ${hauteur}`} aria-hidden>
      {tous.map((t, i) => (
        <polyline key={i} points={t.pts.join(" ")} fill="none" stroke={TEINTES[t.c]} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/**
 * Surface de dessin d'une page : posée par-dessus le reste quand le crayon ou
 * la gomme est choisi. Le crayon ajoute un trait ; la gomme retire le trait
 * touché.
 */
export function SurfaceDeDessin({ page, hauteur, outil, couleur, traits, onTraits }: { page: number; hauteur: number; outil: "crayon" | "gomme"; couleur: Couleur; traits: Trait[]; onTraits: (traits: Trait[]) => void }) {
  const [enCours, setEnCours] = useState<Trait | null>(null);
  const point = (e: React.PointerEvent) => versUnites(e, e.currentTarget);

  function gommer(e: React.PointerEvent) {
    const { x, y } = point(e);
    const touche = (t: Trait) => {
      for (let i = 0; i + 1 < t.pts.length; i += 2) if (Math.hypot(t.pts[i] - x, t.pts[i + 1] - y) < 18) return true;
      return false;
    };
    if (traits.some((t) => t.p === page && touche(t))) onTraits(traits.filter((t) => t.p !== page || !touche(t)));
  }

  return (
    <>
      <Traits traits={[]} page={page} hauteur={hauteur} enCours={enCours} />
      <div
        className="absolute left-0 top-0 touch-none"
        style={{ width: LARGEUR, height: hauteur, cursor: outil === "crayon" ? "crosshair" : "cell" }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          if (outil === "gomme") return gommer(e);
          const { x, y } = point(e);
          setEnCours({ p: page, c: couleur, pts: [Math.round(x), Math.round(y)] });
        }}
        onPointerMove={(e) => {
          if (outil === "gomme") {
            if (e.buttons) gommer(e);
            return;
          }
          if (!enCours) return;
          const { x, y } = point(e);
          const n = enCours.pts.length;
          // Un point tous les 4 « unités » au moins : un trait reste léger à enregistrer.
          if (Math.hypot(enCours.pts[n - 2] - x, enCours.pts[n - 1] - y) >= 4) setEnCours({ ...enCours, pts: [...enCours.pts, Math.round(x), Math.round(y)] });
        }}
        onPointerUp={() => {
          if (enCours && enCours.pts.length >= 4) onTraits([...traits, enCours]);
          setEnCours(null);
        }}
        onPointerCancel={() => setEnCours(null)}
      />
    </>
  );
}
