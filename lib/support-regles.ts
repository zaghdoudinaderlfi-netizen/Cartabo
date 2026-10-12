// Règles du support, sans accès à la base.

export { PAGE_SUPPORT } from "./roles";
export const PAGE_SUPPORT_PLATEFORME = "/plateforme/support";
export const TEXTE_MAX_SUPPORT = 2000;
export const CHAMP_MAX_SUPPORT = 120;

/** Cookie du visiteur de l'accueil : le jeton de son fil, pour le retrouver dans la bulle. */
export const COOKIE_SUPPORT_VISITEUR = "cartabo_support";
export const DUREE_COOKIE_SUPPORT_S = 90 * 24 * 60 * 60;

/** Un jeton de fil tel que le serveur les crée : 32 octets en hexadécimal. */
export const estJetonVisiteur = (valeur: unknown): valeur is string => typeof valeur === "string" && /^[0-9a-f]{64}$/.test(valeur);

export type ErreurSupport = "acces" | "formulaire" | "texteVide" | "tropLong" | "contactObligatoire" | "tropDeMessages" | "introuvable";

const propre = (valeur: unknown) => (typeof valeur === "string" ? valeur.trim() : "");

export function lireMessageSupport(valeur: unknown): { texte: string } | { erreur: ErreurSupport } {
  const texte = propre(valeur);
  if (!texte) return { erreur: "texteVide" };
  return texte.length > TEXTE_MAX_SUPPORT ? { erreur: "tropLong" } : { texte };
}

/** Message d'un visiteur sans compte : il doit dire qui il est et comment le joindre, sinon on ne peut pas lui répondre. */
export function lireMessageVisiteur(champs: { nom: unknown; contact: unknown; texte: unknown }): { nom: string; contact: string; texte: string } | { erreur: ErreurSupport } {
  const message = lireMessageSupport(champs.texte);
  if ("erreur" in message) return message;
  const nom = propre(champs.nom);
  const contact = propre(champs.contact);
  if (!nom || !contact) return { erreur: "contactObligatoire" };
  if (nom.length > CHAMP_MAX_SUPPORT || contact.length > CHAMP_MAX_SUPPORT) return { erreur: "tropLong" };
  // Un email ou un numéro de téléphone : au moins un « @ » ou six chiffres.
  if (!/@/.test(contact) && (contact.match(/\d/g) ?? []).length < 6) return { erreur: "contactObligatoire" };
  return { nom, contact, texte: message.texte };
}
