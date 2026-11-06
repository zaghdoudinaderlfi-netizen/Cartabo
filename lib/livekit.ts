import "server-only";
import { AccessToken, RoomServiceClient, TrackSource, TrackType } from "livekit-server-sdk";
import { adresseApi, droitsLiveKit, DUREE_JETON_S, estProf, identiteLiveKit, lireReglagesSalle, reglageLiveKit, salleLiveKit } from "./livekit-regles";

// Classe virtuelle : le serveur signe, pour chaque personne qui a le droit
// d'entrer dans un cours en direct (vérifié AVANT, dans lib/direct.ts), un
// jeton valable pour la salle de ce cours seulement. Le secret ne quitte jamais
// le serveur.

export const classeVirtuelleOuverte = () => reglageLiveKit() !== null;

export type AccesLiveKit = { url: string; jeton: string; identite: string };

/** Le jeton d'un participant. Nul si LiveKit n'est pas réglé. */
export async function jetonLiveKit(coursId: string, participant: { role: "prof" | "eleve"; userId: string; nom: string; enAttente?: boolean }): Promise<AccesLiveKit | null> {
  const reglage = reglageLiveKit();
  if (!reglage) return null;
  const identite = identiteLiveKit(participant.role, participant.userId);
  const jeton = new AccessToken(reglage.cle, reglage.secret, { identity: identite, name: participant.nom, ttl: DUREE_JETON_S });
  const { sources, ...droits } = droitsLiveKit(participant.role, salleLiveKit(coursId), participant.enAttente);
  jeton.addGrant({ ...droits, ...(sources ? { canPublishSources: sources.map((s) => (s === "camera" ? TrackSource.CAMERA : TrackSource.MICROPHONE)) } : {}) });
  return { url: reglage.url, jeton: await jeton.toJwt(), identite };
}

const service = () => {
  const reglage = reglageLiveKit();
  return reglage ? new RoomServiceClient(adresseApi(reglage.url), reglage.cle, reglage.secret) : null;
};

/** Coupe le micro de tous les élèves de la salle (chacun peut le rouvrir ensuite). Rend le nombre de micros coupés. */
export async function couperLesMicros(coursId: string): Promise<number> {
  const api = service();
  if (!api) return 0;
  const salle = salleLiveKit(coursId);
  const participants = await api.listParticipants(salle).catch(() => []);
  let coupes = 0;
  for (const p of participants) {
    if (estProf(p.identity)) continue;
    for (const piste of p.tracks) {
      if (piste.type === TrackType.AUDIO && !piste.muted) {
        await api.mutePublishedTrack(salle, p.identity, piste.sid, true).then(() => coupes++, () => undefined);
      }
    }
  }
  return coupes;
}

/** Ferme la salle d'un cours terminé : tout le monde en sort. Sans effet si elle n'existe plus. */
export async function fermerLaSalle(coursId: string): Promise<void> {
  await service()?.deleteRoom(salleLiveKit(coursId)).catch(() => undefined);
}

/** La salle d'attente est-elle active pour ce cours ? (réglée par le prof, gardée dans les métadonnées de la salle). */
export async function salleDAttenteActive(coursId: string): Promise<boolean> {
  const api = service();
  if (!api) return false;
  const [salle] = await api.listRooms([salleLiveKit(coursId)]).catch(() => []);
  return lireReglagesSalle(salle?.metadata).attente;
}

/** Active ou coupe la salle d'attente. Couper fait entrer tous ceux qui attendent. */
export async function reglerSalleDAttente(coursId: string, attente: boolean): Promise<boolean> {
  const api = service();
  if (!api) return false;
  const ok = await api.updateRoomMetadata(salleLiveKit(coursId), JSON.stringify({ attente })).then(() => true, () => false);
  if (ok && !attente) await admettreLiveKit(coursId, null);
  return ok;
}

/** Fait entrer un élève qui attend (ou tous, identite nulle) : il voit, entend, parle et répond. */
export async function admettreLiveKit(coursId: string, identite: string | null): Promise<number> {
  const api = service();
  if (!api) return 0;
  const salle = salleLiveKit(coursId);
  const participants = await api.listParticipants(salle).catch(() => []);
  let admis = 0;
  for (const p of participants) {
    if (estProf(p.identity) || (identite && p.identity !== identite) || p.permission?.canSubscribe) continue;
    const { sources, ...droits } = droitsLiveKit("eleve", salle);
    await api
      .updateParticipant(salle, p.identity, { permission: { canSubscribe: droits.canSubscribe, canPublish: droits.canPublish, canPublishData: droits.canPublishData, canPublishSources: (sources ?? []).map((s) => (s === "camera" ? TrackSource.CAMERA : TrackSource.MICROPHONE)) } })
      .then(() => admis++, () => undefined);
  }
  return admis;
}
