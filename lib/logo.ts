import "server-only";
import { randomUUID } from "node:crypto";
import { StockageIndisponible, assurerBucketPublic, supabaseAdmin } from "./supabase";
import { prisma } from "./prisma";

// Logo d'un établissement : image publique (elle figure sur les bulletins et
// les fiches d'identifiants), rangée dans un dossier par établissement.

export const BUCKET_LOGOS = "logos-etablissements";
export const TAILLE_MAX_LOGO = 2 * 1024 * 1024; // 2 Mo
// Pas de SVG : un fichier SVG peut contenir du script.
const TYPES_LOGO: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" };

export type ErreurLogo = "logoTaille" | "logoFormat" | "logoIndisponible" | "logoEchec";

/** Enregistre le logo et met à jour l'établissement. L'ancien fichier est retiré. */
export async function enregistrerLogo(etablissementId: string, fichier: File): Promise<{ ok: true; url: string } | { ok: false; erreur: ErreurLogo }> {
  if (fichier.size > TAILLE_MAX_LOGO) return { ok: false, erreur: "logoTaille" };
  const extension = fichier.name.split(".").pop()?.toLowerCase() ?? "";
  const type = TYPES_LOGO[extension];
  if (!type) return { ok: false, erreur: "logoFormat" };

  try {
    await assurerBucketPublic(BUCKET_LOGOS);
    const chemin = `${etablissementId}/${randomUUID()}.${extension}`;
    const stockage = supabaseAdmin().storage.from(BUCKET_LOGOS);
    const { error } = await stockage.upload(chemin, fichier, { contentType: type, upsert: false });
    if (error) return { ok: false, erreur: "logoEchec" };

    const url = stockage.getPublicUrl(chemin).data.publicUrl;
    const ancien = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { logoUrl: true } });
    await prisma.etablissement.update({ where: { id: etablissementId }, data: { logoUrl: url } });

    const marqueur = `/${BUCKET_LOGOS}/`;
    const position = ancien?.logoUrl?.indexOf(marqueur) ?? -1;
    if (ancien?.logoUrl && position !== -1) await stockage.remove([ancien.logoUrl.slice(position + marqueur.length)]);
    return { ok: true, url };
  } catch (e) {
    if (e instanceof StockageIndisponible) return { ok: false, erreur: "logoIndisponible" };
    // Clé de stockage refusée, réseau… : l'établissement reste sans logo.
    console.error("[logo]", e);
    return { ok: false, erreur: "logoEchec" };
  }
}
