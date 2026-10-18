import "server-only";
import { supabaseAdmin } from "./supabase";

// Stockage des fichiers de leçon : un bucket PRIVÉ. Rien ne s'y lit sans une
// adresse signée, délivrée par lib/cours-fichiers.ts après le contrôle d'accès.
export const BUCKET_COURS = "cours-fichiers";

/**
 * Retire des fichiers du stockage, sans jamais faire échouer l'action en cours :
 * la ligne en base est déjà supprimée, le fichier n'est donc plus atteignable.
 * Un échec laisse un fichier orphelin, signalé dans la console du serveur.
 */
export async function retirerDuStockage(chemins: string[]): Promise<void> {
  if (chemins.length === 0) return;
  try {
    const { error } = await supabaseAdmin().storage.from(BUCKET_COURS).remove(chemins);
    if (error) console.error("[cours] fichiers restés dans le stockage :", chemins.length, error.message);
  } catch (e) {
    console.error("[cours] fichiers restés dans le stockage :", chemins.length, e instanceof Error ? e.message : e);
  }
}

/** Adresse d'envoi signée, valable pour ce seul chemin. Lève si le stockage est indisponible. */
export async function adresseDEnvoi(chemin: string): Promise<string> {
  const { assurerBucketPrive } = await import("./supabase");
  await assurerBucketPrive(BUCKET_COURS);
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).createSignedUploadUrl(chemin);
  if (error || !data) throw error ?? new Error("adresse d'envoi absente");
  return data.signedUrl;
}

/** Taille d'un fichier déposé, ou null s'il n'existe pas. */
export async function tailleDansLeStockage(chemin: string): Promise<number | null> {
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).info(chemin);
  return error || !data ? null : (data.size ?? 0);
}

/**
 * Adresses de lecture signées pour plusieurs fichiers (affichage d'images
 * privées dans une page). Une adresse manquante est rendue nulle : l'image
 * n'apparaît pas, la page reste lisible.
 */
export async function adressesDeLecture(chemins: string[], dureeS: number): Promise<(string | null)[]> {
  if (chemins.length === 0) return [];
  try {
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).createSignedUrls(chemins, dureeS);
    if (error || !data) throw error ?? new Error("adresses absentes");
    return chemins.map((chemin) => data.find((d) => d.path === chemin)?.signedUrl ?? null);
  } catch (e) {
    console.error("[cours] lecture du stockage :", e instanceof Error ? e.message : e);
    return chemins.map(() => null);
  }
}

/** Contenu texte d'un fichier (page HTML d'un enseignant), ou null s'il est absent ou dépasse `tailleMax` octets. */
export async function texteDuStockage(chemin: string, tailleMax: number): Promise<string | null> {
  const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).download(chemin);
  if (error || !data || data.size > tailleMax) return null;
  return data.text();
}
