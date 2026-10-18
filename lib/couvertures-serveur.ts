import "server-only";
import { cache } from "react";
import { prisma } from "./prisma";
import { supabaseAdmin } from "./supabase";
import { BUCKET_COURS } from "./cours-stockage";

// Couvertures, côté serveur :
//  - les photos envoyées par la direction (une par matière, et celle de
//    l'établissement), rangées à un chemin fixe dans le stockage privé :
//    couvertures/<établissement>/<clé>.webp. Aucune colonne en base : la
//    présence du fichier suffit ;
//  - le résumé affiché sous la salutation (copies à corriger, prochain cours,
//    devoirs de la semaine).

/** Poids maximal d'une photo de couverture (redimensionnée en WebP dans le navigateur). */
export const COUVERTURE_OCTETS_MAX = 200 * 1024;
const DUREE_ADRESSE_S = 60 * 60;

/** Clé d'une photo : « etablissement », ou « matiere-<id> ». */
export type CleCouverture = "etablissement" | `matiere-${string}`;
export const cleDeMatiere = (matiereId: string): CleCouverture => `matiere-${matiereId}`;
export const cheminDeCouverture = (etablissementId: string, cle: CleCouverture) => `couvertures/${etablissementId}/${cle}.webp`;

/** Les photos déposées par l'établissement (lues une fois par requête). Jamais d'erreur : sans stockage, aucune photo. */
export const photosDeLEtablissement = cache(async (etablissementId: string): Promise<Set<string>> => {
  try {
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).list(`couvertures/${etablissementId}`, { limit: 200 });
    if (error || !data) return new Set();
    return new Set(data.map((f) => f.name.replace(/\.webp$/, "")));
  } catch {
    return new Set();
  }
});

/** Adresse signée de la photo de l'établissement pour cette clé, ou null s'il n'en a pas envoyé. */
export async function photoDeCouverture(etablissementId: string, cle: CleCouverture): Promise<string | null> {
  if (!(await photosDeLEtablissement(etablissementId)).has(cle)) return null;
  try {
    const { data } = await supabaseAdmin().storage.from(BUCKET_COURS).createSignedUrl(cheminDeCouverture(etablissementId, cle), DUREE_ADRESSE_S);
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

// ── Heure de Tunis ──
function maintenantATunis(maintenant = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", weekday: "short", hour: "numeric", hourCycle: "h23" }).formatToParts(maintenant).map((x) => [x.type, x.value]));
  const jours: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return { jour: jours[p.weekday] ?? 1, heure: Number(p.hour) };
}

export type ProchainCours = { jour: number; heure: number; classe: string; aujourdhui: boolean };

/**
 * Le prochain cours de l'enseignant d'après son emploi du temps (créneaux de
 * l'année en cours) : plus tard aujourd'hui, sinon le premier des jours
 * suivants de la semaine (1 = lundi … 6 = samedi), sinon le premier de la semaine suivante.
 */
export function prochainCreneau(creneaux: { jour: number; heure: number; classe: string }[], maintenant = new Date()): ProchainCours | null {
  if (creneaux.length === 0) return null;
  const { jour, heure } = maintenantATunis(maintenant);
  const rang = (c: { jour: number; heure: number }) => {
    const ecart = (c.jour - jour + 7) % 7;
    // Aujourd'hui mais déjà commencé : la semaine prochaine.
    return (ecart === 0 && c.heure <= heure ? 7 : ecart) * 100 + c.heure;
  };
  const c = [...creneaux].sort((a, b) => rang(a) - rang(b))[0];
  return { ...c, aujourdhui: c.jour === jour && c.heure > heure };
}

/** « 3 copies à corriger · prochain cours » : pour la couverture de l'enseignant, dans une matière ou toutes. */
export async function resumeEnseignant(etablissementId: string, enseignantId: string, matiereId: string | null) {
  const [copies, creneaux] = await Promise.all([
    prisma.copieEleve.count({ where: { statut: "RENDUE", devoir: { etablissementId, cours: { enseignantId, ...(matiereId ? { matiereId } : {}) } } } }),
    prisma.creneauEdt.findMany({
      where: { etablissementId, enseignement: { enseignantId, ...(matiereId ? { matiereId } : {}), classe: { etablissementId, anneeScolaire: { courante: true } } } },
      select: { jour: true, heure: true, enseignement: { select: { classe: { select: { nom: true } } } } },
    }),
  ]);
  return { copies, prochain: prochainCreneau(creneaux.map((c) => ({ jour: c.jour, heure: c.heure, classe: c.enseignement.classe.nom }))) };
}

/** Fin de la semaine de classe (dimanche soir, heure de Tunis), en temps universel. Le dimanche, c'est la semaine qui commence le lendemain. */
export function finDeSemaine(maintenant = new Date()): Date {
  const { jour } = maintenantATunis(maintenant);
  const [a, m, j] = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(maintenant).split("-").map(Number);
  // Dimanche 23:59:59 à Tunis (UTC+1, sans heure d'été) = 22:59:59 UTC.
  return new Date(Date.UTC(a, m - 1, j + (jour === 7 ? 7 : 7 - jour), 22, 59, 59));
}

/** Devoirs du studio ouverts, à rendre d'ici dimanche et pas encore rendus. */
export async function devoirsARendreCetteSemaine(etablissementId: string, eleveId: string, maintenant = new Date()): Promise<number> {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  if (!eleve?.classeId) return 0;
  return prisma.devoirCours.count({
    where: {
      etablissementId,
      classeId: eleve.classeId,
      ouvertLe: { lte: maintenant },
      dateLimite: { gte: maintenant, lte: finDeSemaine(maintenant) },
      copies: { none: { eleveId, statut: { in: ["RENDUE", "CORRIGEE"] } } },
    },
  });
}

// ── Photos envoyées par la direction ──

type Refus = { ok: false; erreur: "introuvable" | "stockage" | "taille" };

/** La clé désigne-t-elle l'établissement, ou une de SES matières ? */
async function cleValide(etablissementId: string, cle: string): Promise<CleCouverture | null> {
  if (cle === "etablissement") return cle;
  const m = /^matiere-([\w-]{1,64})$/.exec(cle);
  if (!m) return null;
  const matiere = await prisma.matiere.findFirst({ where: { id: m[1], etablissementId }, select: { id: true } });
  return matiere ? cleDeMatiere(matiere.id) : null;
}

/** Adresse d'envoi signée (remplace la photo existante) : le navigateur envoie la photo directement au stockage. */
export async function preparerEnvoiCouverture(etablissementId: string, cle: string, taille: number): Promise<{ ok: true; adresse: string } | Refus> {
  const valide = await cleValide(etablissementId, cle);
  if (!valide) return { ok: false, erreur: "introuvable" };
  if (!Number.isInteger(taille) || taille <= 0 || taille > COUVERTURE_OCTETS_MAX) return { ok: false, erreur: "taille" };
  try {
    const { assurerBucketPrive } = await import("./supabase");
    await assurerBucketPrive(BUCKET_COURS);
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).createSignedUploadUrl(cheminDeCouverture(etablissementId, valide), { upsert: true });
    if (error || !data) throw error ?? new Error("adresse absente");
    return { ok: true, adresse: data.signedUrl };
  } catch (e) {
    console.error("[couvertures] envoi :", e instanceof Error ? e.message : e);
    return { ok: false, erreur: "stockage" };
  }
}

/** Après l'envoi : la photo trop lourde (envoi détourné) est retirée. */
export async function confirmerCouverture(etablissementId: string, cle: string): Promise<{ ok: true } | Refus> {
  const valide = await cleValide(etablissementId, cle);
  if (!valide) return { ok: false, erreur: "introuvable" };
  const chemin = cheminDeCouverture(etablissementId, valide);
  try {
    const { data, error } = await supabaseAdmin().storage.from(BUCKET_COURS).info(chemin);
    if (error || !data) return { ok: false, erreur: "stockage" };
    if ((data.size ?? 0) > COUVERTURE_OCTETS_MAX) {
      await supabaseAdmin().storage.from(BUCKET_COURS).remove([chemin]);
      return { ok: false, erreur: "taille" };
    }
    return { ok: true };
  } catch {
    return { ok: false, erreur: "stockage" };
  }
}

/** Revenir à l'image du thème. */
export async function retirerCouverture(etablissementId: string, cle: string): Promise<{ ok: true } | Refus> {
  const valide = await cleValide(etablissementId, cle);
  if (!valide) return { ok: false, erreur: "introuvable" };
  try {
    const { error } = await supabaseAdmin().storage.from(BUCKET_COURS).remove([cheminDeCouverture(etablissementId, valide)]);
    return error ? { ok: false, erreur: "stockage" } : { ok: true };
  } catch {
    return { ok: false, erreur: "stockage" };
  }
}

/** Pour l'écran de la direction : chaque matière (et l'établissement), avec sa photo actuelle s'il y en a une. */
export async function couverturesDeLEtablissement(etablissementId: string) {
  const [matieres, photos] = await Promise.all([
    prisma.matiere.findMany({ where: { etablissementId }, orderBy: { nom: "asc" }, select: { id: true, code: true, nom: true, nomAr: true } }),
    photosDeLEtablissement(etablissementId),
  ]);
  const adresse = async (cle: CleCouverture) => (photos.has(cle) ? photoDeCouverture(etablissementId, cle) : null);
  return {
    etablissement: await adresse("etablissement"),
    matieres: await Promise.all(matieres.map(async (m) => ({ ...m, cle: cleDeMatiere(m.id), photo: await adresse(cleDeMatiere(m.id)) }))),
  };
}
