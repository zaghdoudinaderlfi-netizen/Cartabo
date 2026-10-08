import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Stockage de fichiers. Client serveur uniquement : la clé secrète contourne
// toutes les règles d'accès, elle ne doit jamais atteindre le navigateur.
//
// Créé à la première utilisation, et non à l'import : l'application démarre
// sans clé de stockage, seules les fonctions de fichiers échouent alors.
let client: SupabaseClient | null = null;

export class StockageIndisponible extends Error {
  constructor() {
    super("Le stockage de fichiers n'est pas configuré (SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY).");
  }
}

export function supabaseAdmin(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) throw new StockageIndisponible();
  client = createClient(url, cle, { auth: { persistSession: false } });
  return client;
}

// Bucket public : photos de profil des adultes (voir lib/avatar-photo.ts).
// Public pour que User.avatarPhotoUrl soit utilisable directement en <img src>.
export const BUCKET_AVATARS_PHOTOS = "avatars-photos";

const bucketsVerifies = new Set<string>();

async function assurerBucket(bucket: string, estPublic: boolean) {
  if (bucketsVerifies.has(bucket)) return;

  const { data } = await supabaseAdmin().storage.getBucket(bucket);
  if (!data) {
    const { error } = await supabaseAdmin().storage.createBucket(bucket, { public: estPublic });
    if (error && !error.message.toLowerCase().includes("already exists")) {
      throw error;
    }
  }

  bucketsVerifies.add(bucket);
}

/** Crée le bucket public s'il n'existe pas encore (résultat mémorisé). */
export function assurerBucketPublic(bucket: string) {
  return assurerBucket(bucket, true);
}

/** Même principe, pour un bucket privé (accès par URL signée). */
export function assurerBucketPrive(bucket: string) {
  return assurerBucket(bucket, false);
}
