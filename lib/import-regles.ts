// Imports de la mise en route : lecture d'un tableau (Excel, CSV) de
// professeurs, d'élèves ou de parents, et rapport de TOUTES les lignes en
// erreur. Module pur, sans base de données : testé dans tests/import-regles.test.ts.
//
// Tout ou rien : tant qu'une ligne est en erreur, rien n'est créé. Le rapport
// donne le numéro de chaque ligne du fichier (en-tête et lignes vides comprises).

export type ErreurImport =
  | "importVide"
  | "importColonnes"
  | "importTropLong"
  | "importFichier"
  | "anneeManquante";

// Codes d'erreur d'une ligne (messages « imports.lignes »).
export type ErreurLigne =
  | "nomObligatoire"
  | "nomTropLong"
  | "emailInvalide"
  | "emailEnDouble"
  | "emailUtilise"
  | "affectationIllisible"
  | "classeInconnue"
  | "matiereInconnue"
  | "eleveManquant"
  | "eleveInconnu"
  | "eleveAmbigu"
  | "lienTropLong";

export type LigneEnErreur = { ligne: number; erreur: ErreurLigne; valeur?: string };

export type Analyse<T> = { ok: true; lignes: T[] } | { ok: false; erreur?: ErreurImport; lignesEnErreur: LigneEnErreur[] };

export const MAX_LIGNES: Record<"enseignants" | "eleves" | "parents", number> = { enseignants: 100, eleves: 60, parents: 200 };
const LONGUEUR_MAX = 80;

/** Comparaison souple : sans accents, sans casse, espaces et ponctuation ignorés. */
export function normaliser(valeur: string): string {
  return valeur
    .normalize("NFD")
    .replace(/[̀-ًͯ-ٟـ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

type Ligne = { numero: number; cellules: string[] };

function preparer(tableau: string[][]): { entetes: string[]; corps: Ligne[] } | null {
  const lignes = tableau
    .map((cellules, i) => ({ numero: i + 1, cellules: cellules.map((c) => String(c ?? "").trim().replace(/\s+/g, " ")) }))
    .filter((l) => l.cellules.some((c) => c !== ""));
  if (lignes.length < 2) return null;
  return { entetes: lignes[0].cellules.map(normaliser), corps: lignes.slice(1) };
}

const estArabe = (e: string) => e.includes("arabe") || e.includes("عرب");
const parleEleve = (e: string) => e.includes("eleve") || e.includes("enfant") || e.includes("تلميذ") || e.includes("ابن");
const estPrenom = (e: string) => e.includes("prenom") || e.includes("اسم");
const estNom = (e: string) => (e.includes("nom") && !e.includes("prenom")) || e.includes("لقب");
const estEmail = (e: string) => e.includes("mail") || e.includes("courriel") || e.includes("بريد");

function emailValide(valeur: string): string | null | undefined {
  if (!valeur) return null;
  const email = valeur.toLowerCase();
  return email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
}

type Identite = { nom: string; prenom: string; nomAr: string | null; prenomAr: string | null };
type Colonnes = { nom: number; prenom: number; nomAr: number; prenomAr: number };

/** Colonnes d'identité de la PERSONNE importée (jamais celles « de l'élève » d'un fichier de parents). */
function colonnesIdentite(entetes: string[], { saufEleve = true } = {}): Colonnes | null {
  const trouver = (test: (e: string) => boolean) => entetes.findIndex((e) => test(e) && !(saufEleve && parleEleve(e)));
  const colonnes = {
    prenom: trouver((e) => estPrenom(e) && !estArabe(e)),
    nom: trouver((e) => estNom(e) && !estArabe(e)),
    prenomAr: trouver((e) => estPrenom(e) && estArabe(e)),
    nomAr: trouver((e) => estNom(e) && estArabe(e)),
  };
  return colonnes.nom === -1 || colonnes.prenom === -1 ? null : colonnes;
}

function lireIdentite({ cellules }: Ligne, col: Colonnes): Identite | ErreurLigne {
  const nom = cellules[col.nom] ?? "";
  const prenom = cellules[col.prenom] ?? "";
  const nomAr = cellules[col.nomAr] ?? "";
  const prenomAr = cellules[col.prenomAr] ?? "";
  if (!nom || !prenom) return "nomObligatoire";
  if ([nom, prenom, nomAr, prenomAr].some((c) => c.length > LONGUEUR_MAX)) return "nomTropLong";
  return { nom, prenom, nomAr: nomAr || null, prenomAr: prenomAr || null };
}

const conclure = <T>(lignes: T[], lignesEnErreur: LigneEnErreur[]): Analyse<T> =>
  lignesEnErreur.length > 0 ? { ok: false, lignesEnErreur } : { ok: true, lignes };

// ───────────────────────────────────────────────
//  Élèves d'une classe
// ───────────────────────────────────────────────

export type EleveImporte = Identite;

/** Colonnes « Nom » et « Prénom » (ou اللقب et الاسم), noms arabes en option. */
export function analyserEleves(tableau: string[][]): Analyse<EleveImporte> {
  const table = preparer(tableau);
  if (!table) return { ok: false, erreur: "importVide", lignesEnErreur: [] };
  // « Nom de l'élève » et « Prénom de l'élève » sont acceptés ici.
  const col = colonnesIdentite(table.entetes, { saufEleve: false });
  if (!col) return { ok: false, erreur: "importColonnes", lignesEnErreur: [] };
  if (table.corps.length > MAX_LIGNES.eleves) return { ok: false, erreur: "importTropLong", lignesEnErreur: [] };

  const lignes: EleveImporte[] = [];
  const enErreur: LigneEnErreur[] = [];
  for (const ligne of table.corps) {
    const identite = lireIdentite(ligne, col);
    if (typeof identite === "string") enErreur.push({ ligne: ligne.numero, erreur: identite });
    else lignes.push(identite);
  }
  return conclure(lignes, enErreur);
}

// ───────────────────────────────────────────────
//  Professeurs, avec leurs classes et leurs matières
// ───────────────────────────────────────────────

export type ClasseConnue = { id: string; nom: string };
export type MatiereConnue = { id: string; code: string; nom: string; nomAr: string };
export type EnseignantImporte = Identite & { email: string | null; affectations: { classeId: string; matiereId: string }[] };

/**
 * Colonne « Classes et matières » : « 7 B 1 : Mathématiques ; 7 B 2 : Mathématiques, Physique ».
 * Une classe, deux-points, une ou plusieurs matières séparées par des virgules ;
 * les classes sont séparées par des points-virgules. La colonne peut rester vide.
 */
function lireAffectations(
  cellule: string,
  classes: Map<string, string>,
  matieres: Map<string, string>
): { affectations: { classeId: string; matiereId: string }[] } | { erreur: ErreurLigne; valeur: string } {
  const affectations = new Map<string, { classeId: string; matiereId: string }>();
  for (const bloc of cellule.split(/[;؛\n]/).map((b) => b.trim()).filter(Boolean)) {
    const coupe = bloc.search(/[:：]/);
    if (coupe === -1) return { erreur: "affectationIllisible", valeur: bloc };
    const nomClasse = bloc.slice(0, coupe).trim();
    const nomsMatieres = bloc.slice(coupe + 1).split(/[,،]/).map((m) => m.trim()).filter(Boolean);
    if (!nomClasse || nomsMatieres.length === 0) return { erreur: "affectationIllisible", valeur: bloc };

    const classeId = classes.get(normaliser(nomClasse));
    if (!classeId) return { erreur: "classeInconnue", valeur: nomClasse };
    for (const nomMatiere of nomsMatieres) {
      const matiereId = matieres.get(normaliser(nomMatiere));
      if (!matiereId) return { erreur: "matiereInconnue", valeur: nomMatiere };
      affectations.set(`${classeId}:${matiereId}`, { classeId, matiereId });
    }
  }
  return { affectations: [...affectations.values()] };
}

export function analyserEnseignants(
  tableau: string[][],
  connus: { classes: ClasseConnue[]; matieres: MatiereConnue[]; emailsPris?: Iterable<string> }
): Analyse<EnseignantImporte> {
  const table = preparer(tableau);
  if (!table) return { ok: false, erreur: "importVide", lignesEnErreur: [] };
  const col = colonnesIdentite(table.entetes);
  if (!col) return { ok: false, erreur: "importColonnes", lignesEnErreur: [] };
  if (table.corps.length > MAX_LIGNES.enseignants) return { ok: false, erreur: "importTropLong", lignesEnErreur: [] };

  const iEmail = table.entetes.findIndex(estEmail);
  const iAffectations = table.entetes.findIndex((e) => e.includes("classe") || e.includes("matiere") || e.includes("قسم") || e.includes("اقسام") || e.includes("مواد"));
  const classes = new Map(connus.classes.map((c) => [normaliser(c.nom), c.id]));
  const matieres = new Map(connus.matieres.flatMap((m) => [m.code, m.nom, m.nomAr].map((n) => [normaliser(n), m.id] as const)));
  const emailsVus = new Set<string>();
  const emailsPris = new Set(connus.emailsPris ?? []);

  const lignes: EnseignantImporte[] = [];
  const enErreur: LigneEnErreur[] = [];
  for (const ligne of table.corps) {
    const refuser = (erreur: ErreurLigne, valeur?: string) => enErreur.push({ ligne: ligne.numero, erreur, ...(valeur ? { valeur } : {}) });
    const identite = lireIdentite(ligne, col);
    if (typeof identite === "string") {
      refuser(identite);
      continue;
    }
    const brut = iEmail === -1 ? "" : (ligne.cellules[iEmail] ?? "");
    const email = emailValide(brut);
    if (email === undefined) {
      refuser("emailInvalide", brut);
      continue;
    }
    if (email && emailsVus.has(email)) {
      refuser("emailEnDouble", email);
      continue;
    }
    if (email && emailsPris.has(email)) {
      refuser("emailUtilise", email);
      continue;
    }
    const lecture = lireAffectations(iAffectations === -1 ? "" : (ligne.cellules[iAffectations] ?? ""), classes, matieres);
    if ("erreur" in lecture) {
      refuser(lecture.erreur, lecture.valeur);
      continue;
    }
    if (email) emailsVus.add(email);
    lignes.push({ ...identite, email, affectations: lecture.affectations });
  }
  return conclure(lignes, enErreur);
}

// ───────────────────────────────────────────────
//  Parents, reliés à leurs enfants
// ───────────────────────────────────────────────

export type EleveConnu = { id: string; identifiant: string | null; email: string | null; nom: string; prenom: string | null; classe: string | null };
export type ParentImporte = { nom: string; prenom: string | null; nomAr: string | null; prenomAr: string | null; email: string | null; lien: string | null; eleveIds: string[] };

/**
 * Chaque ligne relie un parent à un ou plusieurs enfants, désignés :
 *  - par leur identifiant de connexion, dans la colonne « Identifiant de
 *    l'élève » (plusieurs séparés par « ; ») ;
 *  - ou, à défaut, par les colonnes « Classe », « Nom de l'élève » et
 *    « Prénom de l'élève ».
 * Deux lignes avec la même adresse email décrivent le même parent : ses
 * enfants s'ajoutent. Le prénom du parent est facultatif.
 */
export function analyserParents(tableau: string[][], connus: { eleves: EleveConnu[]; emailsPris?: Iterable<string> }): Analyse<ParentImporte> {
  const table = preparer(tableau);
  if (!table) return { ok: false, erreur: "importVide", lignesEnErreur: [] };
  const { entetes } = table;

  const iNom = entetes.findIndex((e) => estNom(e) && !estArabe(e) && !parleEleve(e));
  const iPrenom = entetes.findIndex((e) => estPrenom(e) && !estArabe(e) && !parleEleve(e));
  const iNomAr = entetes.findIndex((e) => estNom(e) && estArabe(e) && !parleEleve(e));
  const iPrenomAr = entetes.findIndex((e) => estPrenom(e) && estArabe(e) && !parleEleve(e));
  const iEmail = entetes.findIndex(estEmail);
  const iLien = entetes.findIndex((e) => e.includes("lien") || e.includes("parente") || e.includes("قرابة") || e.includes("صلة"));
  const iIdentifiant = entetes.findIndex((e) => e.includes("identifiant") || e.includes("معرف"));
  const iClasse = entetes.findIndex((e) => e.includes("classe") || e.includes("قسم"));
  const iNomEleve = entetes.findIndex((e) => estNom(e) && parleEleve(e));
  const iPrenomEleve = entetes.findIndex((e) => estPrenom(e) && parleEleve(e));
  const parNom = iClasse !== -1 && iNomEleve !== -1 && iPrenomEleve !== -1;
  if (iNom === -1 || (iIdentifiant === -1 && !parNom)) return { ok: false, erreur: "importColonnes", lignesEnErreur: [] };
  if (table.corps.length > MAX_LIGNES.parents) return { ok: false, erreur: "importTropLong", lignesEnErreur: [] };

  const parIdentifiant = new Map<string, string>();
  const parIdentite = new Map<string, string[]>();
  for (const eleve of connus.eleves) {
    for (const cle of [eleve.identifiant, eleve.email]) if (cle) parIdentifiant.set(cle.toLowerCase(), eleve.id);
    const cle = [eleve.classe ?? "", eleve.nom, eleve.prenom ?? ""].map(normaliser).join("|");
    parIdentite.set(cle, [...(parIdentite.get(cle) ?? []), eleve.id]);
  }
  const emailsPris = new Set(connus.emailsPris ?? []);

  const parents: ParentImporte[] = [];
  const parEmail = new Map<string, ParentImporte>();
  const enErreur: LigneEnErreur[] = [];
  for (const ligne of table.corps) {
    const cellule = (i: number) => (i === -1 ? "" : (ligne.cellules[i] ?? ""));
    const refuser = (erreur: ErreurLigne, valeur?: string) => enErreur.push({ ligne: ligne.numero, erreur, ...(valeur ? { valeur } : {}) });

    const nom = cellule(iNom);
    const textes = [nom, cellule(iPrenom), cellule(iNomAr), cellule(iPrenomAr)];
    if (!nom) {
      refuser("nomObligatoire");
      continue;
    }
    if (textes.some((c) => c.length > LONGUEUR_MAX)) {
      refuser("nomTropLong");
      continue;
    }
    const email = emailValide(cellule(iEmail));
    if (email === undefined) {
      refuser("emailInvalide", cellule(iEmail));
      continue;
    }
    if (email && emailsPris.has(email)) {
      refuser("emailUtilise", email);
      continue;
    }
    const lien = cellule(iLien);
    if (lien.length > 40) {
      refuser("lienTropLong");
      continue;
    }

    // Les enfants : identifiants d'abord, sinon classe + nom + prénom.
    const eleveIds: string[] = [];
    let refus = false;
    const identifiants = cellule(iIdentifiant).split(/[;,؛،\s]+/).map((i) => i.trim().toLowerCase()).filter(Boolean);
    if (identifiants.length > 0) {
      for (const identifiant of identifiants) {
        const id = parIdentifiant.get(identifiant);
        if (!id) {
          refuser("eleveInconnu", identifiant);
          refus = true;
          break;
        }
        eleveIds.push(id);
      }
    } else if (parNom && (cellule(iNomEleve) || cellule(iPrenomEleve))) {
      const designation = `${cellule(iPrenomEleve)} ${cellule(iNomEleve)} (${cellule(iClasse)})`.trim();
      const trouves = parIdentite.get([cellule(iClasse), cellule(iNomEleve), cellule(iPrenomEleve)].map(normaliser).join("|")) ?? [];
      if (trouves.length === 0) {
        refuser("eleveInconnu", designation);
        refus = true;
      } else if (trouves.length > 1) {
        refuser("eleveAmbigu", designation);
        refus = true;
      } else eleveIds.push(trouves[0]);
    } else {
      refuser("eleveManquant");
      refus = true;
    }
    if (refus) continue;

    const existant = email ? parEmail.get(email) : undefined;
    if (existant) {
      existant.eleveIds = [...new Set([...existant.eleveIds, ...eleveIds])];
      continue;
    }
    const parent: ParentImporte = {
      nom,
      prenom: cellule(iPrenom) || null,
      nomAr: cellule(iNomAr) || null,
      prenomAr: cellule(iPrenomAr) || null,
      email,
      lien: lien || null,
      eleveIds: [...new Set(eleveIds)],
    };
    parents.push(parent);
    if (email) parEmail.set(email, parent);
  }
  return conclure(parents, enErreur);
}
