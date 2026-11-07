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

export const OUTILS = ["stylo", "surligneur", "gomme", "ligne", "fleche", "rectangle", "cercle"] as const;
/** Outils qui tracent une forme entre deux points (début, fin). */
export const FORMES = ["ligne", "fleche", "rectangle", "cercle"] as const;
export const estForme = (outil: string) => (FORMES as readonly string[]).includes(outil);
export const COULEURS_POSTIT = ["#fde68a", "#bbf7d0", "#bfdbfe", "#fbcfe8"] as const;
export const POSTITS_MAX = 60;
/** Image posée sur une page (photo, page de PDF) : JPEG/PNG/WebP en data URL, 1,5 Mo au plus. */
export const IMAGE_MAX = 1_500_000;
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
  /** Qui l'a tracé, quand ce n'est pas le prof (élève qui a le stylo). */
  par: z.string().max(80).optional(),
});
export type Trait = z.infer<typeof trait>;
export type Point = Trait["points"][number];
export type Fond = (typeof FONDS)[number];

export const postit = z.object({
  id: z.string().min(1).max(40),
  x: z.number().int().min(0).max(ECHELLE),
  y: z.number().int().min(0).max(ECHELLE),
  texte: z.string().min(1).max(140),
  couleur: z.enum(COULEURS_POSTIT),
  auteur: z.string().max(80),
  par: z.string().max(80),
});
export type Postit = z.infer<typeof postit>;
const image = z.string().max(IMAGE_MAX).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/);

const page = z.number().int().min(0).max(PAGES_MAX - 1);
export const messageTableau = z.discriminatedUnion("t", [
  // Tout le tableau (à l'ouverture, à l'arrivée d'un élève) ; ouvert = faux le ferme.
  z.object({
    t: z.literal("tout"),
    ouvert: z.boolean(),
    page,
    fond: z.enum(FONDS),
    pages: z.array(z.array(trait).max(TRAITS_MAX)).min(1).max(PAGES_MAX),
    notes: z.array(z.array(postit).max(POSTITS_MAX)).max(PAGES_MAX).optional(),
    images: z.array(image.nullable()).max(PAGES_MAX).optional(),
    stylo: z.string().max(80).nullable().optional(),
    postitsOuverts: z.boolean().optional(),
  }),
  // Un trait commencé (ou terminé : il remplace la version partielle).
  z.object({ t: z.literal("trait"), page, trait }),
  // Les points ajoutés à un trait en cours.
  z.object({ t: z.literal("points"), page, id: z.string().max(40), points: z.array(point).max(400) }),
  z.object({ t: z.literal("retirer"), page, id: z.string().max(40) }),
  z.object({ t: z.literal("effacer"), page }),
  z.object({ t: z.literal("page"), page, fond: z.enum(FONDS) }),
  // Post-it ajouté ou déplacé ; retiré.
  z.object({ t: z.literal("postit"), page, postit }),
  z.object({ t: z.literal("retirerPostit"), page, id: z.string().max(40) }),
  // Image de fond d'une page (null : la retirer).
  z.object({ t: z.literal("image"), page, image: image.nullable() }),
  // Du prof seulement : à qui il donne le stylo (null : il le reprend), post-it ouverts aux élèves ou non.
  z.object({ t: z.literal("stylo"), identite: z.string().max(80).nullable() }),
  z.object({ t: z.literal("postits"), ouverts: z.boolean() }),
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

export type EtatTableau = { pages: Trait[][]; notes: Postit[][]; images: (string | null)[]; page: number; fond: Fond; stylo: string | null; postitsOuverts: boolean };
export const tableauVide = (): EtatTableau => ({ pages: [[]], notes: [[]], images: [null], page: 0, fond: "quadrille", stylo: null, postitsOuverts: false });

/**
 * Ce qu'un participant a le droit d'envoyer au tableau. Le prof : tout.
 * L'élève qui a le stylo : ses traits (et retirer les siens). Quand le prof a
 * ouvert les post-it : ajouter les siens. Personne d'autre : rien.
 */
export function messagePermis(m: MessageTableau, emetteur: { prof: boolean; identite: string }, etat: EtatTableau): boolean {
  if (emetteur.prof) return true;
  const aLeStylo = etat.stylo === emetteur.identite;
  switch (m.t) {
    case "trait":
      return aLeStylo && m.trait.par === emetteur.identite && m.page === etat.page;
    case "points":
      return aLeStylo && (etat.pages[m.page] ?? []).some((x) => x.id === m.id && x.par === emetteur.identite);
    case "retirer":
      return (etat.pages[m.page] ?? []).some((x) => x.id === m.id && x.par === emetteur.identite);
    case "postit": {
      const existant = (etat.notes[m.page] ?? []).find((n) => n.id === m.postit.id);
      // Un élève ne crée que ses propres post-it, et ne touche pas à ceux déjà posés.
      return etat.postitsOuverts && m.postit.par === emetteur.identite && !existant && (etat.notes[m.page] ?? []).length < POSTITS_MAX;
    }
    default:
      return false;
  }
}

/** Applique un message reçu à l'état du tableau (sans le modifier en place). */
export function appliquer(etat: EtatTableau, m: MessageTableau): EtatTableau {
  const pages = etat.pages.map((p) => p);
  const notes = etat.notes.map((p) => p);
  const images = [...etat.images];
  const completer = (n: number) => {
    while (pages.length <= n) pages.push([]);
    while (notes.length <= n) notes.push([]);
    while (images.length <= n) images.push(null);
  };
  const sur = (n: number, f: (traits: Trait[]) => Trait[]) => {
    completer(n);
    pages[n] = f(pages[n]);
    return { ...etat, pages, notes, images };
  };
  const surNotes = (n: number, f: (ps: Postit[]) => Postit[]) => {
    completer(n);
    notes[n] = f(notes[n]);
    return { ...etat, pages, notes, images };
  };
  switch (m.t) {
    case "tout": {
      const n = m.pages.length;
      const ns = Array.from({ length: n }, (_, i) => m.notes?.[i] ?? []);
      const is = Array.from({ length: n }, (_, i) => m.images?.[i] ?? null);
      return { pages: m.pages, notes: ns, images: is, page: Math.min(m.page, n - 1), fond: m.fond, stylo: m.stylo ?? null, postitsOuverts: m.postitsOuverts ?? false };
    }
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
    case "postit":
      return surNotes(m.page, (ps) => (ps.some((x) => x.id === m.postit.id) ? ps.map((x) => (x.id === m.postit.id ? m.postit : x)) : [...ps, m.postit].slice(-POSTITS_MAX)));
    case "retirerPostit":
      return surNotes(m.page, (ps) => ps.filter((x) => x.id !== m.id));
    case "image": {
      completer(m.page);
      images[m.page] = m.image;
      return { ...etat, pages, notes, images };
    }
    case "stylo":
      return { ...etat, stylo: m.identite };
    case "postits":
      return { ...etat, postitsOuverts: m.ouverts };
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
  if (estForme(t.outil)) {
    // Forme entre le premier et le dernier point.
    const a = pts[0];
    const b = pts[pts.length - 1];
    ctx.lineWidth = largeur({ outil: "stylo", epaisseur: t.epaisseur }, 0, echelle);
    ctx.beginPath();
    if (t.outil === "rectangle") ctx.rect(Math.min(x(a), x(b)), Math.min(y(a), y(b)), Math.abs(x(b) - x(a)), Math.abs(y(b) - y(a)));
    else if (t.outil === "cercle") ctx.ellipse((x(a) + x(b)) / 2, (y(a) + y(b)) / 2, Math.abs(x(b) - x(a)) / 2, Math.abs(y(b) - y(a)) / 2, 0, 0, Math.PI * 2);
    else {
      ctx.moveTo(x(a), y(a));
      ctx.lineTo(x(b), y(b));
      if (t.outil === "fleche") {
        const angle = Math.atan2(y(b) - y(a), x(b) - x(a));
        const pointe = Math.max(10, ctx.lineWidth * 4);
        for (const d of [-0.45, 0.45]) {
          ctx.moveTo(x(b), y(b));
          ctx.lineTo(x(b) - pointe * Math.cos(angle + d), y(b) - pointe * Math.sin(angle + d));
        }
      }
    }
    ctx.stroke();
    ctx.restore();
    return;
  }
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

/** Le fond du tableau : blanc, quadrillé (5 mm) ou ligné (cahier), et l'image de la page s'il y en a une (centrée, entière). */
export function dessinerFond(ctx: CanvasRenderingContext2D, fond: Fond, l: number, image?: CanvasImageSource & { width: number; height: number }) {
  const h = l / RAPPORT;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, l, h);
  if (image && image.width > 0) {
    const k = Math.min(l / image.width, h / image.height);
    const iw = image.width * k;
    const ih = image.height * k;
    ctx.drawImage(image, (l - iw) / 2, (h - ih) / 2, iw, ih);
    ctx.restore();
    return;
  }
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
