import { z } from "zod";
import { schemaChemin } from "../../medias";

// Vidéo : un fichier envoyé dans le stockage, ou une vidéo YouTube ou Vimeo,
// intégrée sans cookies (youtube-nocookie.com, Vimeo avec dnt=1). Seul
// l'identifiant de la vidéo est gardé : l'adresse intégrée est reconstruite.
export const schema = z.discriminatedUnion("source", [
  z.object({ source: z.literal("aucune"), titre: z.string().max(200), legende: z.string().max(300) }),
  z.object({ source: z.literal("fichier"), chemin: schemaChemin, titre: z.string().max(200), legende: z.string().max(300) }),
  z.object({ source: z.literal("youtube"), idVideo: z.string().regex(/^[\w-]{11}$/), titre: z.string().max(200), legende: z.string().max(300) }),
  z.object({ source: z.literal("vimeo"), idVideo: z.string().regex(/^\d{1,12}$/), titre: z.string().max(200), legende: z.string().max(300) }),
]);
export type PropsVideo = z.infer<typeof schema>;

export const defaut = (): PropsVideo => ({ source: "aucune", titre: "", legende: "" });

/** Lien YouTube ou Vimeo collé par l'enseignant → source et identifiant, ou null. */
export function lireLienVideo(lien: string): { source: "youtube" | "vimeo"; idVideo: string } | null {
  let url: URL;
  try {
    url = new URL(lien.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const hote = url.hostname.replace(/^(www\.|m\.)/, "");
  const yt = (id: string | null | undefined) => (id && /^[\w-]{11}$/.test(id) ? { source: "youtube" as const, idVideo: id } : null);
  if (hote === "youtu.be") return yt(url.pathname.split("/")[1]);
  if (hote === "youtube.com" || hote === "youtube-nocookie.com" || hote === "music.youtube.com") {
    if (url.pathname === "/watch") return yt(url.searchParams.get("v"));
    const [, sorte, id] = url.pathname.split("/");
    if (sorte === "embed" || sorte === "shorts" || sorte === "live" || sorte === "v") return yt(id);
    return null;
  }
  if (hote === "vimeo.com" || hote === "player.vimeo.com") {
    const id = url.pathname.split("/").filter(Boolean).find((p) => /^\d{1,12}$/.test(p));
    return id ? { source: "vimeo", idVideo: id } : null;
  }
  return null;
}

/** Adresse d'intégration, sans cookies de suivi. */
export function adresseIntegree(p: PropsVideo): string | null {
  if (p.source === "youtube") return `https://www.youtube-nocookie.com/embed/${p.idVideo}?rel=0`;
  if (p.source === "vimeo") return `https://player.vimeo.com/video/${p.idVideo}?dnt=1`;
  return null;
}

export function verifier(p: PropsVideo): string | null {
  return p.source === "aucune" || (p.source === "fichier" && !p.chemin) ? "videoManquante" : null;
}

export const medias = (p: PropsVideo) => (p.source === "fichier" && p.chemin ? [p.chemin] : []);
