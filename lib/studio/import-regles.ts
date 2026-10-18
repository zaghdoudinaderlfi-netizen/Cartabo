// « Importer mes documents » (Nouveau cours) : ce qu'on accepte, les limites,
// et le passage des éléments déposés en blocs du studio. Module pur, testé
// dans tests/studio-import.test.ts.
//
// Mode « Document simple » : chaque PDF (ou suite de photos) devient un bloc
// « Document à compléter » (pages rendues en images dans le navigateur), un
// Word devient un bloc « Texte », puis viennent les vidéos et les liens.
import { docDeParagraphes } from "./import-ia-regles";
import { nouveauBloc } from "./blocs/registre";
import { PAGES_MAX } from "./blocs/document/schema";
import { lireLienVideo } from "./blocs/video/schema";
import { lireAdresse } from "./blocs/lien/schema";
import { idDeBloc } from "./regles";
import type { BlocCours } from "./types";

/** Pages d'un PDF, au plus. */
export const PAGES_PDF_MAX = 10;
/** Taille d'un fichier, au plus. */
export const OCTETS_MAX = 20 * 1024 * 1024;
/** Éléments déposés en une fois, au plus. */
export const ELEMENTS_MAX = 20;

export type SorteFichier = "pdf" | "docx" | "image" | "video";
const EXTENSIONS: Record<string, SorteFichier> = { pdf: "pdf", docx: "docx", jpg: "image", jpeg: "image", png: "image", webp: "image", mp4: "video", webm: "video" };
/** Pour le champ de fichier. */
export const ACCEPTES = Object.keys(EXTENSIONS).map((e) => `.${e}`).join(",");

/** La sorte d'un fichier d'après son nom, ou null s'il n'est pas accepté. */
export function sorteDuFichier(nom: string): SorteFichier | null {
  const i = nom.lastIndexOf(".");
  return i < 0 ? null : (EXTENSIONS[nom.slice(i + 1).toLowerCase()] ?? null);
}

export type RefusFichier = "format" | "taille" | "pages" | "vide";

/** Un fichier est-il acceptable (le nombre de pages d'un PDF est compté à part, dans le navigateur) ? */
export function refusDuFichier(nom: string, taille: number, pages?: number): RefusFichier | null {
  if (!sorteDuFichier(nom)) return "format";
  if (taille <= 0) return "vide";
  if (taille > OCTETS_MAX) return "taille";
  if (pages !== undefined && pages > PAGES_PDF_MAX) return "pages";
  return null;
}

export type LienLu = { sorte: "video"; source: "youtube" | "vimeo"; idVideo: string; url: string } | { sorte: "lien"; url: string };

/** Un lien collé : vidéo YouTube ou Vimeo, sinon lien vers un site ; null s'il n'est pas valable. */
export function lireLien(saisie: string): LienLu | null {
  const url = lireAdresse(saisie);
  if (!url) return null;
  const video = lireLienVideo(url);
  return video ? { sorte: "video", ...video, url } : { sorte: "lien", url };
}

/** Un élément prêt à devenir un bloc (fichiers déjà envoyés au stockage). */
export type ElementImporte =
  | { sorte: "document"; nom: string; pages: { chemin: string; largeur: number; hauteur: number; texte: string }[] }
  | { sorte: "texte"; nom: string; paragraphes: string[] }
  | { sorte: "video-fichier"; nom: string; chemin: string }
  | { sorte: "video-lien"; nom: string; source: "youtube" | "vimeo"; idVideo: string }
  | { sorte: "lien"; nom: string; url: string };

const sansExtension = (nom: string) => nom.replace(/\.[a-z0-9]{2,5}$/i, "").slice(0, 160);

/**
 * Les blocs du cours, dans l'ordre : d'abord les documents et les textes (dans
 * l'ordre de dépôt), puis les vidéos et les liens. Un document de plus de
 * PAGES_MAX pages est coupé en plusieurs blocs.
 */
export function blocsImportes(elements: ElementImporte[], existants: Set<string> = new Set()): BlocCours[] {
  const ids = new Set(existants);
  const bloc = (type: string, props: Record<string, unknown>): BlocCours => {
    const id = idDeBloc(ids);
    ids.add(id);
    const b = nouveauBloc(type, id)!;
    return { ...b, props: { ...b.props, ...props } };
  };
  const contenus: BlocCours[] = [];
  const medias: BlocCours[] = [];
  for (const e of elements) {
    if (e.sorte === "document") {
      for (let i = 0; i < e.pages.length; i += PAGES_MAX) contenus.push(bloc("document", { pages: e.pages.slice(i, i + PAGES_MAX), zones: [] }));
    } else if (e.sorte === "texte") {
      // Un Word sans texte ne donne pas de bloc.
      if (e.paragraphes.some((p) => p.trim())) contenus.push(bloc("texte", { doc: docDeParagraphes(e.paragraphes) }));
    } else if (e.sorte === "video-fichier") {
      medias.push(bloc("video", { source: "fichier", chemin: e.chemin, titre: sansExtension(e.nom), legende: "" }));
    } else if (e.sorte === "video-lien") {
      medias.push(bloc("video", { source: e.source, idVideo: e.idVideo, titre: "", legende: "" }));
    } else {
      medias.push(bloc("lien", { url: e.url, libelle: e.nom.slice(0, 160), description: "", style: "carte" }));
    }
  }
  return [...contenus, ...medias];
}

/** Titre proposé : le nom du premier fichier, sans extension. */
export const titrePropose = (noms: string[]) => (noms[0] ? sansExtension(noms[0]).replace(/[_-]+/g, " ").trim() : "");
