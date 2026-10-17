// Type d'appareil choisi (obligatoirement) à la connexion. Il conditionne la
// durée de session : PERSONNEL = session longue, jamais coupée par
// inactivité ; PARTAGE = PC de la salle info, session courte.
export const APPAREILS = ["PERSONNEL", "PARTAGE"] as const;
export type Appareil = (typeof APPAREILS)[number];

export function lireAppareil(valeur: unknown): Appareil | null {
  return APPAREILS.find((a) => a === valeur) ?? null;
}

// PC partagé : déconnexion après 20 min sans action. Le serveur tolère une
// minute de plus, car le navigateur ne signale son activité qu'une fois par
// minute au plus (voir components/surveillance-session-partagee.tsx).
export const INACTIVITE_PARTAGE_MS = 20 * 60 * 1000;
export const TOLERANCE_SERVEUR_MS = 60 * 1000;
export const AVERTISSEMENT_MS = 2 * 60 * 1000;

// Dernière action de l'élève, partagée entre tous ses onglets (localStorage) :
// un onglet resté inactif ne doit pas déconnecter l'élève qui travaille dans
// un autre (cours ou TP ouvert dans un nouvel onglet).
export const CLE_ACTIVITE_PARTAGE = "lfi-derniere-activite";

// Cookie SANS date d'expiration : le navigateur l'efface à sa fermeture, ce
// qui invalide la session d'un PC partagé (voir auth.config.ts).
export const COOKIE_PARTAGE = "lfi-appareil-partage";
