// Visioconférence intégrée (Jitsi hébergé « JaaS », 8x8) — règles pures,
// testées par tests/visio.test.ts.

import { DUREE_MAX_COURS_MS } from "./direct-regles";

export const DOMAINE_VISIO = "8x8.vc";

export type ReglageVisio = { appId: string; cleId: string; clePrivee: string };

/**
 * Les trois réglages de JaaS, lus dans l'environnement : l'identifiant de
 * l'application, celui de la clé d'API et sa clé privée. Nul s'il en manque
 * un : la visio intégrée n'est alors pas proposée, et le lien collé par
 * l'enseignant reste le seul moyen.
 */
export function reglageVisio(env: Record<string, string | undefined> = process.env): ReglageVisio | null {
  const appId = env.JAAS_APP_ID?.trim();
  const cleId = env.JAAS_KEY_ID?.trim();
  // Une clé collée sur une seule ligne garde ses « \n » écrits : on les rétablit.
  const clePrivee = env.JAAS_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  return appId && cleId && clePrivee ? { appId, cleId, clePrivee } : null;
}

/** Nom de la salle d'un cours en direct : propre à ce cours, impossible à deviner. */
export const salleDuCours = (coursId: string) => `cartabo-${coursId}`;

export type Participant = { id: string; nom: string; moderateur: boolean };

/**
 * Ce que dit le jeton d'accès à une salle : valable pour CETTE salle seulement,
 * pour la durée maximale d'un cours ; l'enseignant y est modérateur, pas
 * l'élève ; ni enregistrement, ni diffusion, ni appel téléphonique.
 */
export function contenuDuJeton(appId: string, salle: string, participant: Participant, maintenant: Date = new Date()) {
  const secondes = Math.floor(maintenant.getTime() / 1000);
  return {
    aud: "jitsi",
    iss: "chat",
    sub: appId,
    room: salle,
    iat: secondes,
    nbf: secondes - 10,
    exp: secondes + Math.ceil(DUREE_MAX_COURS_MS / 1000),
    context: {
      user: { id: participant.id, name: participant.nom, moderator: participant.moderateur, avatar: "", email: "", "hidden-from-recorder": false },
      features: { livestreaming: false, recording: false, transcription: false, "outbound-call": false, "sip-outbound-call": false, "file-upload": false },
    },
  };
}
