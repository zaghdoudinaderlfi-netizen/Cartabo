import "server-only";
import { createSign } from "node:crypto";
import { DOMAINE_VISIO, contenuDuJeton, reglageVisio, salleDuCours, type Participant } from "./visio-regles";

// Visioconférence intégrée : le serveur signe, pour chaque personne qui a le
// droit d'entrer dans un cours en direct, un jeton valable pour la salle de ce
// cours. Sans jeton, JaaS n'ouvre pas la salle : connaître son nom ne suffit pas.

const base64url = (texte: string | Buffer) => Buffer.from(texte).toString("base64url");

/** Signe un jeton JaaS (RS256) avec la clé privée de l'application. */
export function signerJeton(reglage: { cleId: string; clePrivee: string }, contenu: object): string {
  const corps = `${base64url(JSON.stringify({ alg: "RS256", kid: reglage.cleId, typ: "JWT" }))}.${base64url(JSON.stringify(contenu))}`;
  return `${corps}.${createSign("RSA-SHA256").update(corps).sign(reglage.clePrivee).toString("base64url")}`;
}

export type AccesVisio = { domaine: string; appId: string; salle: string; jeton: string };

export const visioIntegree = () => reglageVisio() !== null;

/**
 * L'accès d'un participant à la salle d'un cours en direct. À n'appeler
 * qu'APRÈS avoir vérifié que ce compte a le droit d'y entrer (lib/direct.ts).
 * Nul si JaaS n'est pas réglé, ou si la clé est illisible.
 */
export function accesALaSalle(coursId: string, participant: Participant): AccesVisio | null {
  const reglage = reglageVisio();
  if (!reglage) return null;
  const salle = salleDuCours(coursId);
  try {
    return { domaine: DOMAINE_VISIO, appId: reglage.appId, salle, jeton: signerJeton(reglage, contenuDuJeton(reglage.appId, salle, participant)) };
  } catch (e) {
    console.error("[visio] jeton non signé (clé privée illisible ?) :", e instanceof Error ? e.message : e);
    return null;
  }
}
