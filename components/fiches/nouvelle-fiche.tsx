"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { FileUp } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { isoler } from "@/i18n/config";
import { extensionDe } from "@/lib/fichiers";
import { LONGUEUR_MAX_CONSIGNE, LONGUEUR_MAX_TITRE, PAGES_MAX, TAILLE_MAX_HTML } from "@/lib/fiches-interactives-regles";
import { creerFicheAction, enregistrerPagesAction, preparerPageAction } from "@/app/(espace)/enseignant/fiches-actions";

/** Largeur, en pixels, des images de page gardées (assez pour lire un A4 sur grand écran). */
const LARGEUR_IMAGE = 1400;
const IMAGES = new Set(["jpg", "jpeg", "png", "webp"]);
const ACCEPTES = ".pdf,.docx,.html,.htm,.jpg,.jpeg,.png,.webp";
/** Taille maximale du fichier choisi (il est lu dans le navigateur, jamais envoyé tel quel). */
const TAILLE_MAX_FICHIER = 25 * 1024 * 1024;

type ImageDePage = { blob: Blob; largeur: number; hauteur: number };

function versWebp(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resoudre, rejeter) => canvas.toBlob((b) => (b ? resoudre(b) : rejeter(new Error("image illisible"))), "image/webp", 0.82));
}

/** Rend chaque page d'un PDF en image, dans le navigateur. */
async function pagesDuPdf(fichier: File): Promise<ImageDePage[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/vendor/pdf.worker.min.mjs";
  const document_ = await pdfjs.getDocument({ data: await fichier.arrayBuffer() }).promise;
  const pages: ImageDePage[] = [];
  for (let n = 1; n <= Math.min(document_.numPages, PAGES_MAX); n++) {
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
    pages.push({ blob: await versWebp(canvas), largeur: canvas.width, hauteur: canvas.height });
  }
  return pages;
}

/** Ramène une photo à la largeur des pages. */
async function pageDeLImage(fichier: File): Promise<ImageDePage> {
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

/**
 * Création d'un document interactif à partir d'un fichier de l'enseignant. Le
 * fichier est lu dans le navigateur : un PDF ou des images deviennent des
 * images de page, déposées dans le stockage privé ; un Word ou une page HTML
 * deviennent un texte, nettoyé par le serveur. Le document s'ouvre ensuite
 * dans l'éditeur, pour y poser les zones.
 */
export function NouvelleFiche({ matiereId, classes, adresseDesFiches }: { matiereId: string; classes: { id: string; nom: string }[]; /** /enseignant/matieres/…/fiches */ adresseDesFiches: string }) {
  const t = useTranslations("fiches.nouvelle");
  const { addToast } = useToast();
  const router = useRouter();
  const [etape, setEtape] = useState<string | null>(null);

  async function creer(formData: FormData) {
    const fichiers = formData.getAll("fichier").filter((f): f is File => f instanceof File && f.size > 0);
    const erreur = (message: string) => addToast({ type: "error", message });
    if (fichiers.length === 0) return erreur(t("sansFichier"));
    if (fichiers.some((f) => f.size > TAILLE_MAX_FICHIER)) return erreur(t("tropGros"));
    const extensions = fichiers.map((f) => extensionDe(f.name));
    const toutesImages = extensions.every((e) => IMAGES.has(e));
    if (fichiers.length > 1 && !toutesImages) return erreur(t("unSeul"));
    if (fichiers.length > PAGES_MAX) return erreur(t("tropDePages", { n: PAGES_MAX }));

    const saisie = { matiereId, titre: String(formData.get("titre") ?? ""), consigne: String(formData.get("consigne") ?? ""), classeIds: formData.getAll("classeId").filter((v): v is string => typeof v === "string") };
    try {
      setEtape(t("etape.lecture"));
      let html = "";
      let pages: ImageDePage[] = [];
      if (extensions[0] === "docx") {
        const mammoth = await import("mammoth");
        html = (await mammoth.convertToHtml({ arrayBuffer: await fichiers[0].arrayBuffer() })).value;
      } else if (extensions[0] === "html" || extensions[0] === "htm") {
        html = await fichiers[0].text();
      } else if (extensions[0] === "pdf") {
        pages = await pagesDuPdf(fichiers[0]);
      } else if (toutesImages) {
        for (const f of fichiers) pages.push(await pageDeLImage(f));
      } else {
        return erreur(t("format"));
      }
      if (html.length > TAILLE_MAX_HTML * 2) return erreur(t("tropLong"));

      setEtape(t("etape.creation"));
      const cree = await creerFicheAction({ ...saisie, source: pages.length > 0 ? "PAGES" : "HTML", html });
      if (!cree.ok) return erreur(cree.message);

      const adresse = `${adresseDesFiches}/${cree.ficheId}`;
      if (pages.length > 0) {
        const deposees: { chemin: string; largeur: number; hauteur: number }[] = [];
        for (const [i, page] of pages.entries()) {
          setEtape(t("etape.envoi", { n: i + 1, total: pages.length }));
          const prepare = await preparerPageAction(cree.ficheId);
          if (!prepare.ok) {
            erreur(prepare.message);
            return router.push(adresse);
          }
          const depot = await fetch(prepare.adresse, { method: "PUT", headers: { "content-type": "image/webp", "x-upsert": "false" }, body: page.blob }).catch(() => null);
          if (!depot?.ok) {
            erreur(t("echecEnvoi"));
            return router.push(adresse);
          }
          deposees.push({ chemin: prepare.chemin, largeur: page.largeur, hauteur: page.hauteur });
        }
        const enregistre = await enregistrerPagesAction(cree.ficheId, deposees);
        if (!enregistre.ok) erreur(enregistre.message);
      }
      router.push(adresse);
    } catch (e) {
      console.error(e);
      erreur(t("illisible"));
    } finally {
      setEtape(null);
    }
  }

  return (
    <form action={creer} className="flex flex-col gap-3">
      <fieldset disabled={etape !== null} className="contents">
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("champTitre")}</span>
          <input name="titre" required maxLength={LONGUEUR_MAX_TITRE} className="input" dir="auto" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("champConsigne")}</span>
          <textarea name="consigne" rows={2} maxLength={LONGUEUR_MAX_CONSIGNE} className="input" dir="auto" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="field-label">{t("champFichier")}</span>
          <input name="fichier" type="file" required multiple accept={ACCEPTES} className="input h-auto py-2" />
          <span className="text-xs text-ink-muted">{t("fichierAide", { n: PAGES_MAX })}</span>
        </label>
        {classes.length > 1 && (
          <fieldset>
            <legend className="field-label mb-1">{t("classes")}</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {classes.map((c) => (
                <label key={c.id} className="flex min-h-11 items-center gap-2 text-sm text-ink-primary sm:min-h-0">
                  <input type="checkbox" name="classeId" value={c.id} />
                  {isoler(c.nom)}
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-ink-muted">{t("classesAide")}</p>
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="btn-primary">
            <FileUp className="h-4 w-4" aria-hidden />
            {t("creer")}
          </button>
          {etape && <p className="text-sm text-ink-secondary" role="status">{etape}</p>}
        </div>
      </fieldset>
    </form>
  );
}
