import "server-only";
import { readdir, readFile } from "fs/promises";
import path from "path";
import * as cheerio from "cheerio";
import { estNomPageValide } from "./cours-interactif";
import { fichiersDeLaPage, idDePage, type PageCatalogue } from "./catalogue-regles";

// Bibliothèque officielle : les pages HTML de contenu/cours/ (dans le dépôt).
// `nom.html` est la version française, `nom-ar.html` la version arabe ; les
// deux forment une seule page, d'identifiant `nom`.

export const DOSSIER_PAGES = path.join(process.cwd(), "contenu", "cours");

let cache: Promise<PageCatalogue[]> | null = null;

async function titreDe(fichier: string): Promise<string> {
  const html = await readFile(path.join(DOSSIER_PAGES, fichier), "utf-8");
  const $ = cheerio.load(html);
  return ($("title").first().text() || $("h1").first().text() || fichier).replace(/\s+/g, " ").trim().slice(0, 200);
}

async function lireCatalogue(): Promise<PageCatalogue[]> {
  let noms: string[];
  try {
    noms = (await readdir(DOSSIER_PAGES)).filter(estNomPageValide);
  } catch {
    return [];
  }
  const pages = new Map<string, PageCatalogue>();
  for (const fichier of noms.sort()) {
    const id = idDePage(fichier);
    const page = pages.get(id) ?? { id, titreFr: null, titreAr: null, fr: null, ar: null };
    const titre = await titreDe(fichier);
    if (fichier.endsWith("-ar.html")) Object.assign(page, { ar: fichier, titreAr: titre });
    else Object.assign(page, { fr: fichier, titreFr: titre });
    pages.set(id, page);
  }
  return Array.from(pages.values());
}

/** Toutes les pages de la bibliothèque (le contenu ne change qu'au déploiement : lu une fois par instance). */
export function catalogue(): Promise<PageCatalogue[]> {
  cache ??= lireCatalogue();
  return cache;
}

export async function pageDuCatalogue(id: string): Promise<PageCatalogue | null> {
  return (await catalogue()).find((p) => p.id === id) ?? null;
}

export { fichiersDeLaPage };
