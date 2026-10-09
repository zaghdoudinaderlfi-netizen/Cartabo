// Règles des comptes d'un établissement : rôles que la direction gère,
// identifiants de connexion, découpage d'une liste collée. Module pur, sans
// base de données : testé dans tests/comptes-regles.test.ts.

import type { RoleCartabo } from "./roles";

// Codes d'erreur traduits par les Server Actions (messages « comptes.erreurs »).
export type ErreurComptes =
  | "acces"
  | "formulaire"
  | "introuvable"
  | "roleInvalide"
  | "nomObligatoire"
  | "nomTropLong"
  | "emailInvalide"
  | "emailUtilise"
  | "classeObligatoire"
  | "classeInvalide"
  | "soiMeme"
  | "compteDejaUtilise"
  | "pasUnEleve"
  | "pasUnParent"
  | "lienExistant"
  | "aucunParentManquant"
  | "aucunAcces"
  | "importVide"
  | "importColonnes"
  | "importTropLong"
  | "importFichier";

// La direction gère tous les comptes de son établissement, direction comprise.
// Le super-admin n'appartient à aucun établissement : il n'est jamais listé ici.
export const ROLES_ETABLISSEMENT = ["DIRECTION", "VIE_SCOLAIRE", "ENSEIGNANT", "ELEVE", "PARENT"] as const;
export type RoleEtablissement = (typeof ROLES_ETABLISSEMENT)[number];

export function estRoleEtablissement(valeur: unknown): valeur is RoleEtablissement {
  return typeof valeur === "string" && (ROLES_ETABLISSEMENT as readonly string[]).includes(valeur);
}

/** Un compte du personnel n'a jamais de classe ; un élève en a toujours une. */
export function classeAttendue(role: RoleCartabo): boolean {
  return role === "ELEVE";
}

/** Adresse nettoyée (minuscules), `null` si le champ est vide, `undefined` si elle est invalide. */
export function nettoyerEmail(valeur: unknown): string | null | undefined {
  if (valeur === null || valeur === undefined) return null;
  if (typeof valeur !== "string") return undefined;
  const email = valeur.trim().toLowerCase();
  if (!email) return null;
  return email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
}

// ─── Identifiants de connexion ───

function sansAccents(valeur: string): string {
  return valeur.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
}

/**
 * Base d'un identifiant : première lettre du prénom + nom, en lettres latines
 * sans accent. Un nom écrit en arabe ne donne aucune lettre : la base de
 * repli sert alors (« eleve », « parent »…).
 */
export function baseIdentifiant({ nom, prenom }: { nom: string; prenom?: string | null }, repli: string): string {
  const base = sansAccents((prenom ?? "").charAt(0) + nom).replace(/[^a-z]/g, "").slice(0, 24);
  return base.length >= 2 ? base : repli;
}

/**
 * Un identifiant unique par personne : la base, puis un suffixe numérique en
 * cas de doublon avec un identifiant déjà pris ou avec une ligne précédente.
 */
export function genererIdentifiants(
  personnes: { nom: string; prenom?: string | null }[],
  dejaPris: Iterable<string>,
  repli: string
): string[] {
  const pris = new Set(dejaPris);
  return personnes.map((personne) => {
    const base = baseIdentifiant(personne, repli);
    let candidat = base;
    for (let suffixe = 2; pris.has(candidat); suffixe++) candidat = `${base}${suffixe}`;
    pris.add(candidat);
    return candidat;
  });
}

// ─── Import d'une liste d'élèves (lecture du fichier : lib/import-regles.ts) ───


export type LigneImport = { nom: string; prenom: string; nomAr: string | null; prenomAr: string | null };
/** Texte collé : une personne par ligne, cellules séparées par « ; », une tabulation ou « , ». */
export function decouperTexte(texte: string): string[][] {
  const lignes = texte.split(/\r?\n/);
  const separateur = [";", "\t", ","].find((s) => lignes[0]?.includes(s)) ?? ";";
  return lignes.map((l) => l.split(separateur));
}
