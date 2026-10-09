import "server-only";
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";

// Mots de passe provisoires : tirés au hasard par le générateur du système,
// affichés une seule fois, à changer à la première connexion. Seul leur
// hachage est enregistré.

// Sans caractères ambigus (0/O, 1/l/I) : le mot de passe est recopié à la main.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

const groupe = (alphabet: string) => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");

/** Adultes : trois groupes de lettres et chiffres. */
export function genererMotDePasseProvisoire(): string {
  return `${groupe(ALPHABET)}-${groupe(ALPHABET)}-${groupe(ALPHABET)}`;
}

/**
 * Élèves : huit chiffres, sans souci de majuscules ni de clavier arabe ou
 * latin. Plus faible, mais protégé par la limitation des tentatives de
 * connexion (auth.ts) et remplacé dès la première connexion.
 */
export function genererCodeProvisoire(): string {
  return `${groupe("0123456789")}-${groupe("0123456789")}`;
}

export function hacher(motDePasse: string): Promise<string> {
  return bcrypt.hash(motDePasse, 12);
}
