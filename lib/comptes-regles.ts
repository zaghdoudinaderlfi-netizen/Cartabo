// Règles des comptes d'un établissement : rôles que la direction gère, lecture
// d'une liste d'élèves à importer, identifiants de connexion. Module pur, sans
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

// ─── Import d'une liste d'élèves ───

export const IMPORT_MAX_LIGNES = 60;
const LONGUEUR_MAX = 80;

export type LigneImport = { nom: string; prenom: string; nomAr: string | null; prenomAr: string | null };
export type AnalyseImport =
  | { ok: true; lignes: LigneImport[] }
  | { ok: false; erreur: ErreurComptes; ligne?: number };

function colonne(entetes: string[], test: (entete: string) => boolean): number {
  return entetes.findIndex(test);
}

/**
 * Lit un tableau (CSV, Excel ou texte collé) dont la première ligne porte les
 * en-têtes « Nom » et « Prénom » (ou اللقب et الاسم), avec en option les
 * colonnes « Nom arabe » et « Prénom arabe ». Tout ou rien : une seule ligne
 * incomplète refuse l'import et son numéro est renvoyé.
 */
export function analyserImport(tableau: string[][]): AnalyseImport {
  const lignes = tableau
    .map((cellules, i) => ({ numero: i + 1, cellules: cellules.map((c) => String(c ?? "").trim().replace(/\s+/g, " ")) }))
    .filter((l) => l.cellules.some((c) => c !== ""));
  if (lignes.length < 2) return { ok: false, erreur: "importVide" };

  const entetes = lignes[0].cellules.map(sansAccents);
  const arabe = (e: string) => e.includes("arabe") || e.includes("عرب");
  const iPrenom = colonne(entetes, (e) => (e.includes("prenom") || e === "الاسم") && !arabe(e));
  const iNom = colonne(entetes, (e) => ((e.includes("nom") && !e.includes("prenom")) || e === "اللقب") && !arabe(e));
  const iPrenomAr = colonne(entetes, (e) => e.includes("prenom") && arabe(e));
  const iNomAr = colonne(entetes, (e) => e.includes("nom") && !e.includes("prenom") && arabe(e));
  if (iNom === -1 || iPrenom === -1) return { ok: false, erreur: "importColonnes" };

  const corps = lignes.slice(1);
  if (corps.length > IMPORT_MAX_LIGNES) return { ok: false, erreur: "importTropLong" };

  const resultat: LigneImport[] = [];
  for (const { numero, cellules } of corps) {
    const nom = cellules[iNom] ?? "";
    const prenom = cellules[iPrenom] ?? "";
    if (!nom || !prenom) return { ok: false, erreur: "nomObligatoire", ligne: numero };
    const champs = [nom, prenom, cellules[iNomAr] ?? "", cellules[iPrenomAr] ?? ""];
    if (champs.some((c) => c.length > LONGUEUR_MAX)) return { ok: false, erreur: "nomTropLong", ligne: numero };
    resultat.push({ nom, prenom, nomAr: champs[2] || null, prenomAr: champs[3] || null });
  }
  return { ok: true, lignes: resultat };
}

/** Texte collé : une personne par ligne, cellules séparées par « ; », une tabulation ou « , ». */
export function decouperTexte(texte: string): string[][] {
  const lignes = texte.split(/\r?\n/);
  const separateur = [";", "\t", ","].find((s) => lignes[0]?.includes(s)) ?? ";";
  return lignes.map((l) => l.split(separateur));
}
