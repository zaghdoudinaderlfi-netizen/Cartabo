import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  throw new Error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis.");
}

// Client serveur uniquement : la clé service role contourne les policies RLS.
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: { persistSession: false },
});

export const BUCKET_PIECES_JOINTES = "fichiers-lfi";

// Bucket privé : casier numérique (documents partagés par le prof par
// matière, fichiers personnels déposés par les élèves) — voir lib/casier.ts.
export const BUCKET_CASIER = "casier-lfi";

// Bucket public : héberge les images extraites des cours importés depuis
// Word, pour qu'elles puissent être affichées directement (<img src>) sans
// passer par une URL signée.
export const BUCKET_IMAGES_COURS = "images-cours-lfi";

// Bucket public : fichiers HTML/PDF/Word déposés via le formulaire de
// création simplifié (5 boutons). Public pour que `fichierUrl` soit
// directement utilisable en <a href> / <iframe src> côté élève.
export const BUCKET_COURS_SIMPLE = "cours";

// Bucket public : fichier optionnel joint à un dépôt de compte-rendu élève
// (ex: document de recherche). Public pour que `CompteRendu.fichierUrl`
// soit directement utilisable en <a href> côté prof, sans URL signée.
export const BUCKET_COMPTES_RENDUS = "comptes-rendus-lfi";

// Bucket public : photo de profil importée par un élève ou un prof (voir
// lib/avatar-photo.ts). Public pour que User.avatarPhotoUrl soit directement
// utilisable en <img src>, sans URL signée.
export const BUCKET_AVATARS_PHOTOS = "avatars-photos-lfi";

const bucketsVerifies = new Set<string>();

/**
 * Crée le bucket public s'il n'existe pas encore. Idempotent : le résultat
 * est mémorisé en mémoire pour éviter un aller-retour Supabase à chaque
 * upload.
 */
export async function assurerBucketPublic(bucket: string) {
  if (bucketsVerifies.has(bucket)) return;

  const { data } = await supabaseAdmin.storage.getBucket(bucket);
  if (!data) {
    const { error } = await supabaseAdmin.storage.createBucket(bucket, { public: true });
    if (error && !error.message.toLowerCase().includes("already exists")) {
      throw error;
    }
  }

  bucketsVerifies.add(bucket);
}

/** Même principe qu'assurerBucketPublic, pour un bucket privé (accès via URL signée). */
export async function assurerBucketPrive(bucket: string) {
  if (bucketsVerifies.has(bucket)) return;

  const { data } = await supabaseAdmin.storage.getBucket(bucket);
  if (!data) {
    const { error } = await supabaseAdmin.storage.createBucket(bucket, { public: false });
    if (error && !error.message.toLowerCase().includes("already exists")) {
      throw error;
    }
  }

  bucketsVerifies.add(bucket);
}
