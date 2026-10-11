// Règles du support, sans accès à la base.

export { PAGE_SUPPORT } from "./roles";
export const PAGE_SUPPORT_PLATEFORME = "/plateforme/support";
export const TEXTE_MAX_SUPPORT = 2000;
export const CHAMP_MAX_SUPPORT = 120;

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
