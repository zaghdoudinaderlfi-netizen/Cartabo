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
