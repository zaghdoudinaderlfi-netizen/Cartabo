// Messagerie — règles pures (aucune dépendance serveur), testées par
// tests/messagerie-regles.test.ts. Les liens précis (« enseignant de MA
// classe », « parent d'un élève de MES classes ») sont vérifiés en base par
// lib/messagerie.ts.

import type { RoleCartabo } from "./roles";

export type RoleMessagerie = Exclude<RoleCartabo, "SUPER_ADMIN">;

export const ROLES_PERSONNEL: readonly RoleMessagerie[] = ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT"];

/**
 * À quels rôles un compte peut ouvrir une discussion.
 * - Un élève : ses enseignants et la vie scolaire. Jamais un autre élève, ni un parent.
 * - Un parent : les enseignants de ses enfants, la vie scolaire et la direction.
 * - Un enseignant : le personnel, les élèves de ses classes et leurs parents.
 * - La vie scolaire et la direction : tout l'établissement.
 */
const ROLES_JOIGNABLES: Record<RoleMessagerie, readonly RoleMessagerie[]> = {
  ELEVE: ["ENSEIGNANT", "VIE_SCOLAIRE"],
  PARENT: ["ENSEIGNANT", "VIE_SCOLAIRE", "DIRECTION"],
  ENSEIGNANT: ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"],
  VIE_SCOLAIRE: ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"],
  DIRECTION: ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"],
};

export function aLaMessagerie(role: RoleCartabo): role is RoleMessagerie {
  return role !== "SUPER_ADMIN";
}

export function rolesJoignables(role: RoleCartabo): readonly RoleMessagerie[] {
  return aLaMessagerie(role) ? ROLES_JOIGNABLES[role] : [];
}

export function estPersonnel(role: string): boolean {
  return (ROLES_PERSONNEL as readonly string[]).includes(role);
}

export const OBJET_MAX = 120;
export const TEXTE_MAX = 4000;
export const DESTINATAIRES_MAX = 60;

export type ErreurMessagerie = "acces" | "formulaire" | "texteVide" | "texteTropLong" | "objetTropLong" | "aucunDestinataire" | "tropDeDestinataires" | "destinataireRefuse" | "introuvable" | "fichierRefuse" | "fichierTrop" | "fichierTaille" | "stockage" | "sonMessage" | "dejaSignale" | "motifTropLong";

type Refus = { ok: false; erreur: ErreurMessagerie };

/** Le texte d'un message : borné, et non vide sauf s'il accompagne une pièce jointe. Les sauts de ligne sont gardés. */
export function lireTexte(valeur: unknown, { videPermis = false }: { videPermis?: boolean } = {}): { ok: true; texte: string } | Refus {
  if (typeof valeur !== "string") return { ok: false, erreur: "formulaire" };
  const texte = valeur.replace(/\r\n/g, "\n").trim();
  if (!texte && !videPermis) return { ok: false, erreur: "texteVide" };
  if (texte.length > TEXTE_MAX) return { ok: false, erreur: "texteTropLong" };
  return { ok: true, texte };
}

export type NouvelleDiscussion = { objet: string; texte: string; destinataireIds: string[] };

export function lireNouvelleDiscussion(champs: { objet: unknown; texte: unknown; destinataires: unknown[] }, options: { videPermis?: boolean } = {}): ({ ok: true } & NouvelleDiscussion) | Refus {
  const texte = lireTexte(champs.texte, options);
  if (!texte.ok) return texte;
  if (champs.objet !== null && champs.objet !== undefined && typeof champs.objet !== "string") return { ok: false, erreur: "formulaire" };
  const objet = (champs.objet ?? "").replace(/\s+/g, " ").trim();
  if (objet.length > OBJET_MAX) return { ok: false, erreur: "objetTropLong" };
  if (champs.destinataires.some((d) => typeof d !== "string" || !d)) return { ok: false, erreur: "formulaire" };
  const destinataireIds = [...new Set(champs.destinataires as string[])];
  if (destinataireIds.length === 0) return { ok: false, erreur: "aucunDestinataire" };
  if (destinataireIds.length > DESTINATAIRES_MAX) return { ok: false, erreur: "tropDeDestinataires" };
  return { ok: true, objet, texte: texte.texte, destinataireIds };
}

/**
 * Répartit les destinataires en discussions. Entre membres du personnel, une
 * seule discussion commune. Dès qu'un élève ou un parent est destinataire,
 * chacun reçoit SA discussion : sinon, en répondant, des élèves (ou des
 * familles) s'écriraient entre eux, ce que la messagerie ne permet pas.
 */
export function repartirEnDiscussions<T extends { id: string; role: string }>(destinataires: readonly T[]): T[][] {
  if (destinataires.length === 0) return [];
  return destinataires.every((d) => estPersonnel(d.role)) ? [[...destinataires]] : destinataires.map((d) => [d]);
}

/** Première ligne d'un message, raccourcie : l'aperçu de la liste et le texte de la notification. */
export function extrait(texte: string, longueur = 90): string {
  const ligne = texte.replace(/\s+/g, " ").trim();
  return ligne.length > longueur ? `${ligne.slice(0, longueur - 1).trimEnd()}…` : ligne;
}

/** « 14:05 » pour un message du jour (heure de Tunis), « 9 oct. » sinon. Chiffres latins en arabe, comme en Tunisie. */
export function formaterQuand(langue: string, date: Date, maintenant: Date = new Date()): string {
  const locale = langue === "ar" ? "ar-TN" : "fr-FR";
  const jour = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(d);
  const options: Intl.DateTimeFormatOptions =
    jour(date) === jour(maintenant) ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : { day: "numeric", month: "short", ...(jour(date).slice(0, 4) === jour(maintenant).slice(0, 4) ? {} : { year: "numeric" }) };
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: "Africa/Tunis", numberingSystem: "latn" }).format(date);
}

/** Date et heure complètes d'un message, dans le fil. */
export function formaterDateHeure(langue: string, date: Date): string {
  return new Intl.DateTimeFormat(langue === "ar" ? "ar-TN" : "fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Africa/Tunis", numberingSystem: "latn" }).format(date);
}

// ───────────────────────────────────────────────
//  Pièces jointes
// ───────────────────────────────────────────────

/** Seuls les enseignants et la direction joignent un fichier. Un élève, un parent ou la vie scolaire n'en joignent pas. */
export const ROLES_AVEC_FICHIERS: readonly RoleCartabo[] = ["ENSEIGNANT", "DIRECTION"];
export function peutJoindreUnFichier(role: RoleCartabo): boolean {
  return ROLES_AVEC_FICHIERS.includes(role);
}
export const FICHIERS_MAX_MESSAGE = 3;

export type FichierJoint = { chemin: string; nom: string };

/** Les pièces jointes annoncées par le formulaire : deux listes de même longueur (chemins, noms). */
export function lireFichiersJoints(chemins: unknown[], noms: unknown[]): { ok: true; fichiers: FichierJoint[] } | Refus {
  if (chemins.length !== noms.length || [...chemins, ...noms].some((v) => typeof v !== "string" || !v)) return { ok: false, erreur: "formulaire" };
  if (chemins.length > FICHIERS_MAX_MESSAGE) return { ok: false, erreur: "fichierTrop" };
  if (new Set(chemins).size !== chemins.length) return { ok: false, erreur: "formulaire" };
  return { ok: true, fichiers: chemins.map((chemin, i) => ({ chemin: chemin as string, nom: noms[i] as string })) };
}

/** Dossier des pièces jointes d'un compte dans le stockage : il ne joint que ce qu'il y a lui-même déposé. */
export const dossierDesMessages = (etablissementId: string, auteurId: string) => `${etablissementId}/messages/${auteurId}/`;

/** Vrai si ce chemin est un fichier du dossier de ce compte : un identifiant et une extension permise, rien d'autre. */
export function cheminDeSesMessages(chemin: unknown, etablissementId: string, auteurId: string, extensions: readonly string[]): chemin is string {
  if (typeof chemin !== "string") return false;
  const dossier = dossierDesMessages(etablissementId, auteurId);
  if (!chemin.startsWith(dossier)) return false;
  const [identifiant, extension, ...reste] = chemin.slice(dossier.length).split(".");
  return reste.length === 0 && /^[0-9a-f-]{36}$/.test(identifiant) && extensions.includes(extension);
}

// ───────────────────────────────────────────────
//  Signalement
// ───────────────────────────────────────────────

/** La direction et la vie scolaire lisent les messages signalés de leur établissement. */
export const ROLES_MODERATION: readonly RoleCartabo[] = ["DIRECTION", "VIE_SCOLAIRE"];
export function peutModerer(role: RoleCartabo): boolean {
  return ROLES_MODERATION.includes(role);
}
export const MOTIF_MAX = 300;

export function lireMotif(valeur: unknown): { ok: true; motif: string } | Refus {
  if (valeur !== null && valeur !== undefined && typeof valeur !== "string") return { ok: false, erreur: "formulaire" };
  const motif = (valeur ?? "").replace(/\s+/g, " ").trim();
  if (motif.length > MOTIF_MAX) return { ok: false, erreur: "motifTropLong" };
  return { ok: true, motif };
}

/**
 * Rôles dont le compte voit la présence en ligne : l'enseignant voit ses
 * élèves, la direction et la vie scolaire voient le personnel. Un élève ou un
 * parent ne voit la présence de personne.
 */
export function rolesVisiblesEnLigne(role: RoleCartabo): readonly RoleMessagerie[] {
  if (role === "ENSEIGNANT") return ["ELEVE"];
  if (role === "DIRECTION") return ["ENSEIGNANT", "VIE_SCOLAIRE"];
  if (role === "VIE_SCOLAIRE") return ["ENSEIGNANT", "DIRECTION"];
  return [];
}
