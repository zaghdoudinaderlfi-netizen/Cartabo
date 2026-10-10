// Upload/suppression de la photo de profil (voir User.avatarPhotoUrl) —
// séparé de lib/avatar.ts (qui génère les avatars dessinés Avataaars) car ce
// module importe supabaseAdmin : lib/avatar.ts, lui, est importé par des
// composants client (AvatarDisplay via app-shell.tsx), et embarquer
// supabaseAdmin dans ce module aurait fait fuiter la clé service role dans
// le bundle client.
import { randomUUID } from "crypto";
import { supabaseAdmin, assurerBucketPublic, BUCKET_AVATARS_PHOTOS, StockageIndisponible } from "./supabase";
import { nomFichierSur } from "./fichiers";

/** Le message est un code d'erreur, traduit par l'action (messages « profil.erreurs »). */
export class AvatarPhotoError extends Error {
  constructor(public readonly code: "photoTaille" | "photoFormat" | "photoIndisponible" | "photoEchec") {
    super(code);
  }
}

const TAILLE_MAX_PHOTO = 5 * 1024 * 1024; // 5 Mo
const EXTENSIONS_PHOTO = new Set(["png", "jpg", "jpeg", "gif", "webp"]);

/** Upload la photo et renvoie son URL publique complète (à stocker telle quelle). */
export async function televerserPhotoAvatar(userId: string, fichier: File): Promise<string> {
  if (fichier.size > TAILLE_MAX_PHOTO) {
    throw new AvatarPhotoError("photoTaille");
  }

  const ext = fichier.name.split(".").pop()?.toLowerCase() ?? "";
  if (!EXTENSIONS_PHOTO.has(ext)) {
    throw new AvatarPhotoError("photoFormat");
  }

  try {
    await assurerBucketPublic(BUCKET_AVATARS_PHOTOS);
  } catch (erreur) {
    // Clé absente, ou refusée par le stockage : un message, pas une page d'erreur.
    if (!(erreur instanceof StockageIndisponible)) {
      console.error("[avatar] stockage refusé :", erreur instanceof Error ? erreur.message : erreur);
    }
    throw new AvatarPhotoError("photoIndisponible");
  }

  const nomNettoye = nomFichierSur(fichier.name);
  const chemin = `${userId}/${randomUUID()}-${nomNettoye}`;

  const { error } = await supabaseAdmin().storage.from(BUCKET_AVATARS_PHOTOS).upload(chemin, fichier, {
    contentType: fichier.type || "image/png",
    upsert: false,
  });
  if (error) throw new AvatarPhotoError("photoEchec");

  const { data } = supabaseAdmin().storage.from(BUCKET_AVATARS_PHOTOS).getPublicUrl(chemin);
  return data.publicUrl;
}

/** Supprime la photo précédente du stockage à partir de son URL publique. */
export async function supprimerPhotoAvatar(url: string | null) {
  if (!url) return;
  const marqueur = `/${BUCKET_AVATARS_PHOTOS}/`;
  const index = url.indexOf(marqueur);
  if (index === -1) return;
  const chemin = url.slice(index + marqueur.length);
  await supabaseAdmin().storage.from(BUCKET_AVATARS_PHOTOS).remove([chemin]);
}
