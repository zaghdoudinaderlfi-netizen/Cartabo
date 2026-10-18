"use client";

// Un PDF ou des photos deviennent des images de page, dans le navigateur
// (le fichier d'origine n'est jamais envoyé) : documents interactifs et outil
// « Document à compléter » du studio.

/** Largeur, en pixels, des images de page gardées (assez pour lire un A4 sur grand écran). */
export const LARGEUR_IMAGE = 1400;

/** `texte` : le texte de la page quand le PDF en contient (pas un scan), pour la lecture à voix haute. */
export type ImageDePage = { blob: Blob; largeur: number; hauteur: number; texte?: string };

/** Texte d'une page de PDF, lignes rétablies (pdf.js signale les fins de ligne par `hasEOL`). */
export const TEXTE_PAGE_MAX = 20_000;
function texteDesMorceaux(morceaux: unknown[]): string {
  let texte = "";
  for (const m of morceaux) {
    if (!m || typeof m !== "object" || !("str" in m)) continue;
    const { str, hasEOL } = m as { str: string; hasEOL?: boolean };
    texte += str + (hasEOL ? "\n" : "");
  }
  return texte.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, TEXTE_PAGE_MAX);
}

function versWebp(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resoudre, rejeter) => canvas.toBlob((b) => (b ? resoudre(b) : rejeter(new Error("image illisible"))), "image/webp", 0.82));
}

/** Rend chaque page d'un PDF en image (au plus `pagesMax`). */
export async function pagesDuPdf(fichier: File, pagesMax: number, avancement?: (faites: number, total: number) => void): Promise<ImageDePage[]> {
  // Version « legacy » : polyfills compris (les tablettes des classes n'ont pas toujours le dernier navigateur).
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const document_ = await pdfjs.getDocument({ data: await fichier.arrayBuffer() }).promise;
  const pages: ImageDePage[] = [];
  for (let n = 1; n <= Math.min(document_.numPages, pagesMax); n++) {
    const page = await document_.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const vue = page.getViewport({ scale: LARGEUR_IMAGE / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vue.width);
    canvas.height = Math.round(vue.height);
    const contexte = canvas.getContext("2d")!;
    contexte.fillStyle = "#fff";
    contexte.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: contexte, viewport: vue, canvas }).promise;
    const texte = await page.getTextContent().then((c) => texteDesMorceaux(c.items), () => "");
    pages.push({ blob: await versWebp(canvas), largeur: canvas.width, hauteur: canvas.height, texte });
    avancement?.(n, Math.min(document_.numPages, pagesMax));
  }
  return pages;
}

/** Ramène une photo à la largeur des pages. */
export async function pageDeLImage(fichier: File): Promise<ImageDePage> {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, LARGEUR_IMAGE / image.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * echelle);
  canvas.height = Math.round(image.height * echelle);
  const contexte = canvas.getContext("2d")!;
  contexte.fillStyle = "#fff";
  contexte.fillRect(0, 0, canvas.width, canvas.height);
  contexte.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { blob: await versWebp(canvas), largeur: canvas.width, hauteur: canvas.height };
}

/** Nombre de pages d'un PDF (lu dans le navigateur), pour refuser tout de suite un PDF trop long. */
export async function nombreDePages(fichier: File): Promise<number> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const document_ = await pdfjs.getDocument({ data: await fichier.arrayBuffer() }).promise;
  const n = document_.numPages;
  await document_.cleanup();
  return n;
}

/** Envoi direct d'un fichier vers le stockage (adresse signée), avec sa progression (0 à 1). */
export function envoyerAvecProgression(adresse: string, type: string, corps: Blob, progression: (p: number) => void): Promise<boolean> {
  return new Promise((resoudre) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", adresse);
    xhr.setRequestHeader("content-type", type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => e.lengthComputable && progression(e.loaded / e.total);
    xhr.onload = () => resoudre(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resoudre(false);
    xhr.send(corps);
  });
}
