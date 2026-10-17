import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "../prisma";
import { supabaseAdmin } from "../supabase";
import { outilsAvancesOuverts } from "../tableau-de-bord";
import { BUCKET_COURS, adresseDEnvoi, adressesDeLecture, retirerDuStockage, tailleDansLeStockage } from "../cours-stockage";
import { SORTES_MEDIA, cheminDeLEtablissement, cheminDuCours, dossierDuCours, lireMedia, type SorteMedia } from "./medias";

// Images et vidéos des cours du studio (voir lib/studio/medias.ts). Seul
// l'enseignant du cours envoie un fichier dans le dossier de SON cours ; la
// taille réelle est relue dans le stockage avant d'être acceptée.

export type ErreurMedia = "formule" | "introuvable" | "mediaFormat" | "mediaTaille" | "stockage";
type Refus = { ok: false; erreur: ErreurMedia };

/** Durée de validité d'une adresse de lecture dans le studio (une séance de travail). */
export const VALIDITE_LECTURE_S = 3 * 60 * 60;

async function sonCours(etablissementId: string, enseignantId: string, coursId: string): Promise<true | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return { ok: false, erreur: "formule" };
  // L'enseignant du cours, ou un collègue invité à le modifier.
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, statut: { not: "ARCHIVE" }, OR: [{ enseignantId }, { coEditeurs: { some: { enseignantId } } }] }, select: { id: true } });
  return cours ? true : { ok: false, erreur: "introuvable" };
}

/** Adresse d'envoi signée pour une image ou une vidéo d'un cours de l'enseignant. */
export async function preparerEnvoiMedia(etablissementId: string, enseignantId: string, coursId: string, sorte: SorteMedia, nom: string, taille: number): Promise<{ ok: true; adresse: string; chemin: string; type: string } | Refus> {
  const droit = await sonCours(etablissementId, enseignantId, coursId);
  if (droit !== true) return droit;
  const lu = lireMedia(sorte, nom, taille);
  if (!lu.ok) return lu;
  try {
    const chemin = `${dossierDuCours(etablissementId, coursId)}${randomUUID()}.${lu.extension}`;
    return { ok: true, adresse: await adresseDEnvoi(chemin), chemin, type: lu.type };
  } catch (e) {
    console.error("[studio] envoi de fichier :", e instanceof Error ? e.message : e);
    return { ok: false, erreur: "stockage" };
  }
}

/** Fichier déposé : vérifié (dossier du cours, taille réelle), puis son adresse de lecture. */
export async function confirmerMedia(etablissementId: string, enseignantId: string, coursId: string, sorte: SorteMedia, chemin: unknown): Promise<{ ok: true; chemin: string; adresse: string } | Refus> {
  const droit = await sonCours(etablissementId, enseignantId, coursId);
  if (droit !== true) return droit;
  if (!cheminDuCours(chemin, etablissementId, coursId) || !lireMedia(sorte, chemin, 0).ok) return { ok: false, erreur: "introuvable" };
  try {
    const taille = await tailleDansLeStockage(chemin);
    if (taille === null) return { ok: false, erreur: "introuvable" };
    if (taille <= 0 || taille > SORTES_MEDIA[sorte].tailleMax) {
      await retirerDuStockage([chemin]);
      return { ok: false, erreur: "mediaTaille" };
    }
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).createSignedUrl(chemin, VALIDITE_LECTURE_S);
    if (error || !data) throw error ?? new Error("adresse absente");
    return { ok: true, chemin, adresse: data.signedUrl };
  } catch (e) {
    console.error("[studio] confirmation de fichier :", e instanceof Error ? e.message : e);
    return { ok: false, erreur: "stockage" };
  }
}

/** Adresses de lecture des fichiers d'un contenu, limitées aux fichiers de l'établissement. */
export async function adressesDesMedias(etablissementId: string, chemins: string[], dureeS = VALIDITE_LECTURE_S): Promise<Record<string, string>> {
  const permis = chemins.filter((c) => cheminDeLEtablissement(c, etablissementId)).slice(0, 200);
  const adresses = await adressesDeLecture(permis, dureeS);
  return Object.fromEntries(permis.flatMap((c, i) => (adresses[i] ? [[c, adresses[i]]] : [])));
}
