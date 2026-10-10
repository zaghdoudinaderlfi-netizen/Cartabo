// Règles pures des documents interactifs (sans base de données), testées par
// tests/fiches-interactives-regles.test.ts.
//
// Repère des zones : la largeur d'une page vaut toujours 1000 unités, quelle
// que soit la taille de l'écran ; x, y, l et h sont dans ces unités.

export type ErreurFiche =
  | "acces"
  | "formulaire"
  | "formule"
  | "introuvable"
  | "titreObligatoire"
  | "titreTropLong"
  | "consigneTropLongue"
  | "classeInconnue"
  | "trop"
  | "documentVide"
  | "documentTropLong"
  | "pagesTrop"
  | "pageInvalide"
  | "zonesInvalides"
  | "sansContenu"
  | "dejaRendue"
  | "commentaireTropLong"
  | "stockage";

export const LONGUEUR_MAX_TITRE = 120;
export const LONGUEUR_MAX_CONSIGNE = 500;
export const LONGUEUR_MAX_COMMENTAIRE = 1000;
/** Documents qu'un enseignant peut ouvrir dans une matière. */
export const FICHES_MAX = 60;
export const PAGES_MAX = 20;
export const ZONES_MAX = 150;
/** Taille d'un document HTML nettoyé (les images d'un Word y sont incluses). */
export const TAILLE_MAX_HTML = 1_500_000;
/** Taille d'une image de page dans le stockage. */
export const TAILLE_MAX_PAGE = 2 * 1024 * 1024;
export const LONGUEUR_MAX_TEXTE = 2000;
export const LONGUEUR_MAX_CHAMP = 200;
export const LIENS_MAX = 100;
/** Points gardés pour les traits au crayon (un point = deux nombres). */
export const POINTS_MAX = 8000;
/** Largeur d'une page, dans le repère des zones. */
export const LARGEUR = 1000;
/** Hauteur maximale d'une page dans ce repère (une page HTML peut être longue). */
export const HAUTEUR_MAX = 60_000;

/**
 * Types de zone : « texte » (écrire plusieurs lignes), « champ » (compléter un
 * mot ou un nombre), « case » (cocher), « couleur » (colorier une forme),
 * « point » (à relier à un autre point).
 */
export const TYPES_DE_ZONE = ["texte", "champ", "case", "couleur", "point"] as const;
export type TypeDeZone = (typeof TYPES_DE_ZONE)[number];
export type Zone = { id: string; page: number; type: TypeDeZone; x: number; y: number; l: number; h: number; /** Réponse attendue (champ : le texte ; case : « oui » si elle doit être cochée ; couleur : la couleur ; point : l'identifiant du point à relier). Vide : pas de correction automatique. */ attendu: string };

/** Couleurs du coloriage et du crayon. */
export const COULEURS = ["rouge", "orange", "jaune", "vert", "bleu", "violet", "rose", "noir"] as const;
export type Couleur = (typeof COULEURS)[number];
export const TEINTES: Record<Couleur, string> = { rouge: "#d93a2b", orange: "#ee8a1d", jaune: "#f2c81e", vert: "#2f9e5b", bleu: "#2f6fd0", violet: "#7c4dc9", rose: "#e0568f", noir: "#1c2420" };

export type Trait = { p: number; c: Couleur; pts: number[] };
export type Valeurs = { champs: Record<string, string | boolean>; liens: [string, string][]; traits: Trait[] };
export const VALEURS_VIDES: Valeurs = { champs: {}, liens: [], traits: [] };

export type FicheSaisie = { titre: string; consigne: string };

const ligne = (valeur: string) => valeur.replace(/\s+/g, " ").trim();
const nombre = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 10) / 10 : null);
const objet = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const ID_ZONE = /^[a-z0-9]{4,16}$/;

/** Titre et consigne d'un document. */
export function lireFiche(champs: { titre: unknown; consigne: unknown }): { fiche: FicheSaisie } | { erreur: ErreurFiche } {
  if (typeof champs.titre !== "string" || (champs.consigne !== null && champs.consigne !== undefined && typeof champs.consigne !== "string")) return { erreur: "formulaire" };
  const titre = ligne(champs.titre);
  if (!titre) return { erreur: "titreObligatoire" };
  if (titre.length > LONGUEUR_MAX_TITRE) return { erreur: "titreTropLong" };
  const consigne = (champs.consigne ?? "").replace(/\r\n?/g, "\n").trim();
  if (consigne.length > LONGUEUR_MAX_CONSIGNE) return { erreur: "consigneTropLongue" };
  return { fiche: { titre, consigne } };
}

/**
 * Les zones qu'un enseignant enregistre : chacune tient dans une page qui
 * existe, a un type connu et un identifiant unique. Tout le reste est refusé
 * en bloc (l'éditeur n'envoie jamais de zone invalide).
 */
export function lireZones(brut: unknown, nbPages: number): { zones: Zone[] } | { erreur: ErreurFiche } {
  if (!Array.isArray(brut) || brut.length > ZONES_MAX) return { erreur: "zonesInvalides" };
  const zones: Zone[] = [];
  const vus = new Set<string>();
  for (const element of brut) {
    const z = objet(element);
    if (!z || typeof z.id !== "string" || !ID_ZONE.test(z.id) || vus.has(z.id)) return { erreur: "zonesInvalides" };
    const type = TYPES_DE_ZONE.find((t) => t === z.type);
    const page = typeof z.page === "number" && Number.isInteger(z.page) && z.page >= 0 && z.page < nbPages ? z.page : null;
    const [x, y, l, h] = [nombre(z.x, 0, LARGEUR), nombre(z.y, 0, HAUTEUR_MAX), nombre(z.l, 8, LARGEUR), nombre(z.h, 8, HAUTEUR_MAX)];
    if (!type || page === null || x === null || y === null || l === null || h === null || x + l > LARGEUR + 1) return { erreur: "zonesInvalides" };
    if (z.attendu !== undefined && typeof z.attendu !== "string") return { erreur: "zonesInvalides" };
    vus.add(z.id);
    zones.push({ id: z.id, page, type, x, y, l, h, attendu: ligne(z.attendu ?? "").slice(0, LONGUEUR_MAX_CHAMP) });
  }
  // Un point ne se relie qu'à un autre point du document.
  const points = new Set(zones.filter((z) => z.type === "point").map((z) => z.id));
  for (const z of zones) if (z.type === "point" && z.attendu && (!points.has(z.attendu) || z.attendu === z.id)) z.attendu = "";
  return { zones };
}

/** Relit des zones déjà enregistrées (colonne JSON) : ce qui n'a pas la bonne forme est ignoré. */
export function zonesEnregistrees(brut: unknown, nbPages: number): Zone[] {
  const lecture = lireZones(brut, Math.max(1, nbPages));
  return "zones" in lecture ? lecture.zones : [];
}

/** Paire de points, toujours dans le même ordre : deux élèves qui relient A–B et B–A ont la même réponse. */
const paire = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

/**
 * Ce qu'un élève a saisi, nettoyé d'après les zones du document : une valeur
 * par zone connue et du bon type, des liens entre points existants, des traits
 * bornés. Tout ce qui dépasse ou ne correspond à rien est écarté, sans erreur.
 */
export function lireValeurs(brut: unknown, zones: Zone[], nbPages: number): Valeurs {
  const donnees = objet(brut) ?? {};
  const saisis = objet(donnees.champs) ?? {};
  const champs: Valeurs["champs"] = {};
  for (const z of zones) {
    if (!Object.prototype.hasOwnProperty.call(saisis, z.id)) continue;
    const v = saisis[z.id];
    if (z.type === "case") {
      if (v === true) champs[z.id] = true;
    } else if (z.type === "couleur") {
      if (typeof v === "string" && (COULEURS as readonly string[]).includes(v)) champs[z.id] = v;
    } else if (z.type === "texte" || z.type === "champ") {
      if (typeof v !== "string") continue;
      const texte = z.type === "champ" ? ligne(v).slice(0, LONGUEUR_MAX_CHAMP) : v.replace(/\r\n?/g, "\n").slice(0, LONGUEUR_MAX_TEXTE);
      if (texte.trim()) champs[z.id] = texte;
    }
  }

  const points = new Set(zones.filter((z) => z.type === "point").map((z) => z.id));
  const liens: [string, string][] = [];
  const vus = new Set<string>();
  for (const lien of Array.isArray(donnees.liens) ? donnees.liens.slice(0, LIENS_MAX * 2) : []) {
    if (!Array.isArray(lien) || lien.length !== 2 || typeof lien[0] !== "string" || typeof lien[1] !== "string") continue;
    const [a, b] = paire(lien[0], lien[1]);
    if (a === b || !points.has(a) || !points.has(b) || vus.has(`${a}|${b}`) || liens.length >= LIENS_MAX) continue;
    vus.add(`${a}|${b}`);
    liens.push([a, b]);
  }

  return { champs, liens, traits: lireTraits(donnees.traits, nbPages) };
}

/** Traits au crayon : couleur connue, page existante, coordonnées dans le repère ; le total de points est borné. */
export function lireTraits(brut: unknown, nbPages: number): Trait[] {
  const traits: Trait[] = [];
  let reste = POINTS_MAX;
  for (const element of Array.isArray(brut) ? brut : []) {
    const t = objet(element);
    const couleur = t && COULEURS.find((c) => c === t.c);
    if (!t || !couleur || typeof t.p !== "number" || !Number.isInteger(t.p) || t.p < 0 || t.p >= nbPages || !Array.isArray(t.pts)) continue;
    const pts: number[] = [];
    for (let i = 0; i + 1 < t.pts.length && reste > 0; i += 2) {
      const [x, y] = [nombre(t.pts[i], -50, LARGEUR + 50), nombre(t.pts[i + 1], -50, HAUTEUR_MAX)];
      if (x === null || y === null) break;
      pts.push(Math.round(x), Math.round(y));
      reste--;
    }
    if (pts.length >= 4) traits.push({ p: t.p, c: couleur, pts });
    if (reste <= 0) break;
  }
  return traits;
}

const sansAccents = (texte: string) => texte.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Correction automatique : pour chaque zone qui a une réponse attendue, si la
 * réponse de l'élève est juste. Un champ se compare sans accents ni
 * majuscules, et la virgule vaut le point ; plusieurs réponses acceptées se
 * séparent par « | ».
 */
export function corriger(zones: Zone[], valeurs: Valeurs): { justes: number; total: number; parZone: Record<string, boolean> } {
  const parZone: Record<string, boolean> = {};
  const lies = new Set(valeurs.liens.map(([a, b]) => `${a}|${b}`));
  for (const z of zones) {
    if (!z.attendu) continue;
    const v = valeurs.champs[z.id];
    if (z.type === "champ") {
      const donne = sansAccents(typeof v === "string" ? v : "").replace(",", ".");
      parZone[z.id] = donne !== "" && z.attendu.split("|").some((a) => sansAccents(a).replace(",", ".") === donne);
    } else if (z.type === "case") {
      parZone[z.id] = (v === true) === (z.attendu === "oui");
    } else if (z.type === "couleur") {
      parZone[z.id] = v === z.attendu;
    } else if (z.type === "point") {
      // Un lien attendu est compté une fois, sur le point qui le porte.
      const [a, b] = paire(z.id, z.attendu);
      parZone[z.id] = lies.has(`${a}|${b}`);
    }
  }
  const resultats = Object.values(parZone);
  return { justes: resultats.filter(Boolean).length, total: resultats.length, parZone };
}

/** Nombre de zones où l'élève a saisi quelque chose (les points comptent par lien tracé). */
export const zonesRemplies = (valeurs: Valeurs) => Object.keys(valeurs.champs).length + valeurs.liens.length + (valeurs.traits.length > 0 ? 1 : 0);

/** Dossier des images de page d'un document dans le stockage. */
export const dossierDeLaFiche = (etablissementId: string, ficheId: string) => `${etablissementId}/fiches/${ficheId}/`;

/** Vrai si ce chemin est bien une image de page de ce document (un identifiant, extension webp). */
export function cheminDeLaFiche(chemin: unknown, etablissementId: string, ficheId: string): chemin is string {
  if (typeof chemin !== "string") return false;
  const dossier = dossierDeLaFiche(etablissementId, ficheId);
  return chemin.startsWith(dossier) && /^[0-9a-f-]{36}\.webp$/.test(chemin.slice(dossier.length));
}

export type PageImage = { chemin: string; largeur: number; hauteur: number };

/** Relit les pages enregistrées (colonne JSON). */
export function pagesEnregistrees(brut: unknown): PageImage[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((p) => {
    const page = objet(p);
    return page && typeof page.chemin === "string" && typeof page.largeur === "number" && typeof page.hauteur === "number" && page.largeur > 0 && page.hauteur > 0 ? [{ chemin: page.chemin, largeur: page.largeur, hauteur: page.hauteur }] : [];
  });
}
