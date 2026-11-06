// Classe virtuelle (LiveKit) — règles pures, testées par tests/livekit.test.ts.

import { DUREE_MAX_COURS_MS } from "./direct-regles";

export type ReglageLiveKit = { url: string; cle: string; secret: string };

/**
 * Les trois réglages de LiveKit, lus dans l'environnement : l'adresse du
 * projet (wss://…), la clé d'API et son secret. Nul s'il en manque un, ou si
 * l'adresse n'est pas en wss:// : la classe virtuelle n'est alors pas proposée.
 */
export function reglageLiveKit(env: Record<string, string | undefined> = process.env): ReglageLiveKit | null {
  const url = env.LIVEKIT_URL?.trim().replace(/\/+$/, "");
  const cle = env.LIVEKIT_API_KEY?.trim();
  const secret = env.LIVEKIT_API_SECRET?.trim();
  if (!url || !cle || !secret || !/^wss:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url)) return null;
  return { url, cle, secret };
}

/** L'adresse HTTPS de l'API du projet (couper les micros, fermer la salle), déduite de l'adresse wss://. */
export const adresseApi = (url: string) => url.replace(/^wss:/i, "https:");

/** Nom de la salle d'un cours en direct : propre à ce cours. Le jeton seul y fait entrer. */
export const salleLiveKit = (coursId: string) => `cartabo-${coursId}`;

/** Identité dans la salle : le rôle en tête, pour que chaque écran reconnaisse le prof sans rien demander au serveur. */
export const identiteLiveKit = (role: "prof" | "eleve", userId: string) => `${role}-${userId}`;
export const estProf = (identite: string) => identite.startsWith("prof-");
/** L'identifiant Cartabo d'un participant (sans le préfixe de rôle). */
export const userIdDe = (identite: string) => identite.replace(/^(prof|eleve)-/, "");

/** Durée de validité d'un jeton : celle d'un cours (au-delà, le cours est fermé de toute façon). */
export const DUREE_JETON_S = Math.ceil(DUREE_MAX_COURS_MS / 1000);

/**
 * Ce que chacun peut faire dans la salle. Le prof : tout, et il administre la
 * salle (couper un micro). L'élève : son micro et sa caméra seulement — pas de
 * partage d'écran ; ses messages de données (réponses aux questions en direct)
 * ne partent que vers le prof (lib/direct-projection.ts).
 * Ni l'un ni l'autre n'enregistre. En salle d'attente, l'élève entre sans
 * rien voir, entendre ni envoyer : le prof le fait entrer (admettreLiveKit).
 */
export function droitsLiveKit(role: "prof" | "eleve", salle: string, enAttente = false): { room: string; roomJoin: true; roomAdmin: boolean; canPublish: boolean; canSubscribe: boolean; canPublishData: boolean; roomRecord: false; sources: ("microphone" | "camera")[] | null } {
  return role === "prof"
    ? { room: salle, roomJoin: true, roomAdmin: true, canPublish: true, canSubscribe: true, canPublishData: true, roomRecord: false, sources: null }
    : { room: salle, roomJoin: true, roomAdmin: false, canPublish: !enAttente, canSubscribe: !enAttente, canPublishData: !enAttente, roomRecord: false, sources: ["microphone", "camera"] };
}

/** Réglages de la salle gardés par LiveKit (métadonnées de la salle) : rien en base. */
export type ReglagesSalle = { attente: boolean };
export function lireReglagesSalle(metadonnees: string | undefined | null): ReglagesSalle {
  try {
    const r = JSON.parse(metadonnees || "{}");
    return { attente: r?.attente === true };
  } catch {
    return { attente: false };
  }
}
