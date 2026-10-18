// Règles de la bibliothèque officielle, sans base ni disque. Testées dans tests/cours-html-bibliotheque.test.ts.

export type LanguePage = "fr" | "ar";

export type PageCatalogue = {
  /** Nom du fichier sans « .html » ni « -ar » : nadtech-nsi-ch1. */
  id: string;
  titreFr: string | null;
  titreAr: string | null;
  /** Fichier de chaque langue, s'il existe. */
  fr: string | null;
  ar: string | null;
};

export const MOTIF_ID_PAGE = /^[a-z0-9][a-z0-9-]{0,150}$/;

/** `nom.html` et `nom-ar.html` → `nom`. */
export function idDePage(fichier: string): string {
  return fichier.replace(/\.html$/, "").replace(/-ar$/, "");
}

/** Le fichier à servir : celui de la langue demandée, sinon l'autre. */
export function fichiersDeLaPage(page: PageCatalogue, langue: LanguePage): { fichier: string; langue: LanguePage } | null {
  const autre: LanguePage = langue === "fr" ? "ar" : "fr";
  const voulu = page[langue];
  if (voulu) return { fichier: voulu, langue };
  const repli = page[autre];
  return repli ? { fichier: repli, langue: autre } : null;
}

/** Titre à montrer dans une langue d'interface (repli sur l'autre langue, puis sur l'identifiant). */
export function titreDeLaPage(page: PageCatalogue, langue: LanguePage): string {
  return (langue === "ar" ? page.titreAr ?? page.titreFr : page.titreFr ?? page.titreAr) ?? page.id;
}

/**
 * En-tête CSP d'une page servie : « sandbox » lui donne une origine opaque,
 * même ouverte seule dans un onglet (pas de session, pas d'accès à Cartabo).
 * Repris par next.config.ts, dont l'en-tête général écraserait sinon celui de la route.
 */
export const CSP_PAGE = "sandbox allow-scripts allow-forms allow-modals allow-popups allow-downloads; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; object-src 'none'";

/**
 * Page HTML d'un enseignant (niveau B) : en plus, aucune connexion réseau depuis
 * la page (fetch, XHR, WebSocket) : elle ne peut rien envoyer au dehors ; le
 * travail de l'élève passe par le lecteur (postMessage).
 */
export const CSP_PAGE_ENSEIGNANT = `${CSP_PAGE}; connect-src 'none'`;

/** Attributs de l'iframe qui affiche une page : mêmes droits que l'en-tête CSP de la route, sans allow-same-origin. */
export const SANDBOX_PAGE = "allow-scripts allow-forms allow-modals allow-popups allow-downloads";

/** Adresse d'une page servie par Cartabo (route app/bibliotheque/[page]). */
export function adresseDePage(page: string, langue: LanguePage, contexte: { devoir?: string; cours?: string; impression?: boolean }): string {
  const q = new URLSearchParams({ langue });
  if (contexte.devoir) q.set("devoir", contexte.devoir);
  else if (contexte.cours) q.set("cours", contexte.cours);
  if (contexte.impression) q.set("impression", "1");
  return `/bibliotheque/${encodeURIComponent(page)}?${q}`;
}

/** Adresse d'une page HTML d'enseignant (route app/page-html/[bloc]), dans le contexte d'un devoir ou d'un cours. */
export function adresseDePageEnseignant(bloc: string, langue: LanguePage, contexte: { devoir?: string; cours?: string; impression?: boolean }): string {
  return adresseDePage(bloc, langue, contexte).replace(/^\/bibliotheque\//, "/page-html/");
}
