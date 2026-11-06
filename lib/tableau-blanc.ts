// Tableau blanc (classe virtuelle et outil de classe) : traits, messages
// échangés dans la salle et dessin sur un canvas. Règles pures, testées par
// tests/tableau-blanc.test.ts. Coordonnées entières de 0 à 10 000 sur un
// tableau au format 16:9 : le même dessin se redimensionne sur chaque écran.

import { z } from "zod";

export const SUJET_TABLEAU = "cartabo-tableau";
export const ECHELLE = 10_000;
export const RAPPORT = 16 / 9;
export const PAGES_MAX = 20;
export const TRAITS_MAX = 2_000;
export const POINTS_MAX = 5_000;

export const OUTILS = ["stylo", "surligneur", "gomme"] as const;
export const COULEURS = ["#1b2a23", "#2B5C9E", "#c23b2f", "#2f8f6b", "#e3793b", "#6B4FA0"] as const;
export const EPAISSEURS = [3, 6, 12] as const;
export const FONDS = ["blanc", "quadrille", "lignes"] as const;

const point = z.tuple([z.number().int().min(0).max(ECHELLE), z.number().int().min(0).max(ECHELLE), z.number().int().min(0).max(100)]);
export const trait = z.object({
  id: z.string().min(1).max(40),
  outil: z.enum(OUTILS),
  couleur: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  epaisseur: z.number().min(1).max(60),
  points: z.array(point).max(POINTS_MAX),
});
export type Trait = z.infer<typeof trait>;
export type Point = Trait["points"][number];
export type Fond = (typeof FONDS)[number];

const page = z.number().int().min(0).max(PAGES_MAX - 1);
export const messageTableau = z.discriminatedUnion("t", [
  // Tout le tableau (à l'ouverture, à l'arrivée d'un élève) ; ouvert = faux le ferme.
  z.object({ t: z.literal("tout"), ouvert: z.boolean(), page, fond: z.enum(FONDS), pages: z.array(z.array(trait).max(TRAITS_MAX)).min(1).max(PAGES_MAX) }),
  // Un trait commencé (ou terminé : il remplace la version partielle).
  z.object({ t: z.literal("trait"), page, trait }),
  // Les points ajoutés à un trait en cours.
  z.object({ t: z.literal("points"), page, id: z.string().max(40), points: z.array(point).max(400) }),
  z.object({ t: z.literal("retirer"), page, id: z.string().max(40) }),
  z.object({ t: z.literal("effacer"), page }),
  z.object({ t: z.literal("page"), page, fond: z.enum(FONDS) }),
]);
export type MessageTableau = z.infer<typeof messageTableau>;

export function lireMessageTableau(texte: string): MessageTableau | null {
  if (texte.length > 3_000_000) return null;
  try {
    const r = messageTableau.safeParse(JSON.parse(texte));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

export type EtatTableau = { pages: Trait[][]; page: number; fond: Fond };
export const tableauVide = (): EtatTableau => ({ pages: [[]], page: 0, fond: "quadrille" });

/** Applique un message reçu à l'état du tableau (sans le modifier en place). */
export function appliquer(etat: EtatTableau, m: MessageTableau): EtatTableau {
  const pages = etat.pages.map((p) => p);
  const sur = (n: number, f: (traits: Trait[]) => Trait[]) => {
    while (pages.length <= n) pages.push([]);
    pages[n] = f(pages[n]);
    return { ...etat, pages };
  };
  switch (m.t) {
    case "tout":
      return { pages: m.pages, page: Math.min(m.page, m.pages.length - 1), fond: m.fond };
    case "trait":
      return sur(m.page, (ts) => (ts.some((x) => x.id === m.trait.id) ? ts.map((x) => (x.id === m.trait.id ? m.trait : x)) : [...ts, m.trait].slice(-TRAITS_MAX)));
    case "points":
      return sur(m.page, (ts) => ts.map((x) => (x.id === m.id ? { ...x, points: [...x.points, ...m.points].slice(0, POINTS_MAX) } : x)));
    case "retirer":
      return sur(m.page, (ts) => ts.filter((x) => x.id !== m.id));
    case "effacer":
      return sur(m.page, () => []);
    case "page": {
      const s = sur(m.page, (ts) => ts);
      return { ...s, page: m.page, fond: m.fond };
    }
  }
}

/** Largeur du trait à ce point : le stylet module selon la pression (0 à 100), la souris et le doigt non. */
export function largeur(t: Pick<Trait, "outil" | "epaisseur">, pression: number, echellePx: number): number {
  const base = t.outil === "surligneur" ? t.epaisseur * 3 : t.outil === "gomme" ? t.epaisseur * 4 : t.epaisseur;
  const facteur = t.outil === "stylo" && pression > 0 ? 0.45 + pression / 90 : 1;
  return Math.max(1, base * facteur * echellePx);
}

/** Dessine un trait sur un contexte 2D de largeur `l` pixels (le tableau est en 16:9). */
export function dessinerTrait(ctx: CanvasRenderingContext2D, t: Trait, l: number) {
  if (t.points.length === 0) return;
  const h = l / RAPPORT;
  const x = (p: Point) => (p[0] / ECHELLE) * l;
  const y = (p: Point) => (p[1] / ECHELLE) * h;
  const echelle = l / 1000;
  ctx.save();
  ctx.globalCompositeOperation = t.outil === "gomme" ? "destination-out" : "source-over";
  ctx.globalAlpha = t.outil === "surligneur" ? 0.35 : 1;
  ctx.strokeStyle = t.couleur;
  ctx.fillStyle = t.couleur;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const pts = t.points;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(x(pts[0]), y(pts[0]), largeur(t, pts[0][2], echelle) / 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (t.outil === "surligneur") {
    // D'un seul tracé : la transparence ne s'accumule pas sur les chevauchements.
    ctx.lineWidth = largeur(t, 0, echelle);
    ctx.beginPath();
    ctx.moveTo(x(pts[0]), y(pts[0]));
    for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(x(pts[i]), y(pts[i]), (x(pts[i]) + x(pts[i + 1])) / 2, (y(pts[i]) + y(pts[i + 1])) / 2);
    ctx.lineTo(x(pts[pts.length - 1]), y(pts[pts.length - 1]));
    ctx.stroke();
  } else {
    // Segment par segment, pour suivre la pression ; courbes lissées par les milieux.
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const m1 = i > 1 ? [(x(pts[i - 2]) + x(a)) / 2, (y(pts[i - 2]) + y(a)) / 2] : [x(a), y(a)];
      const m2 = [(x(a) + x(b)) / 2, (y(a) + y(b)) / 2];
      ctx.lineWidth = largeur(t, (a[2] + b[2]) / 2, echelle);
      ctx.beginPath();
      ctx.moveTo(m1[0], m1[1]);
      ctx.quadraticCurveTo(x(a), y(a), m2[0], m2[1]);
      if (i === pts.length - 1) ctx.lineTo(x(b), y(b));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Le fond du tableau : blanc, quadrillé (5 mm) ou ligné (cahier). */
export function dessinerFond(ctx: CanvasRenderingContext2D, fond: Fond, l: number) {
  const h = l / RAPPORT;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, l, h);
  if (fond !== "blanc") {
    const pas = l / (fond === "quadrille" ? 48 : 24);
    ctx.strokeStyle = fond === "quadrille" ? "rgba(43,92,158,0.14)" : "rgba(43,92,158,0.22)";
    ctx.lineWidth = Math.max(1, l / 1600);
    ctx.beginPath();
    for (let yy = pas; yy < h; yy += pas) {
      ctx.moveTo(0, yy);
      ctx.lineTo(l, yy);
    }
    if (fond === "quadrille") {
      for (let xx = pas; xx < l; xx += pas) {
        ctx.moveTo(xx, 0);
        ctx.lineTo(xx, h);
      }
    }
    ctx.stroke();
    if (fond === "lignes") {
      // Marge rouge, comme sur un cahier.
      ctx.strokeStyle = "rgba(194,59,47,0.35)";
      ctx.beginPath();
      ctx.moveTo(l * 0.08, 0);
      ctx.lineTo(l * 0.08, h);
      ctx.stroke();
    }
  }
  ctx.restore();
}
