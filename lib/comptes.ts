import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma, type StatutCompte } from "@prisma/client";
import { prisma } from "./prisma";
import { genererCodeProvisoire, genererMotDePasseProvisoire, hacher } from "./mot-de-passe";
import { formaterNomComplet } from "./utilisateurs";
import type { EnseignantImporte, ParentImporte } from "./import-regles";
import {
  genererIdentifiants,
  baseIdentifiant,
  type ErreurComptes,
  type LigneImport,
  type RoleEtablissement,
} from "./comptes-regles";

// Comptes d'un établissement, gérés par sa direction.
//
// Même règle d'isolement que lib/structure.ts : chaque fonction reçoit
// l'établissement de l'appelant (lib/acces.ts) et ne lit ni ne modifie aucun
// compte hors de lui. Un compte d'une autre école, comme un compte
// super-admin, répond « introuvable ».
// Vérifié par tests/comptes-isolement.test.ts.

export type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; erreur: ErreurComptes };

/** Ce qu'il faut remettre à la personne : affiché une seule fois, jamais relu en base. */
export type Acces = { nomComplet: string; connexion: string; motDePasse: string; /** Adresse du compte, s'il en a une (envoi par email). */ email?: string | null };

const reussi = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });
const OK = reussi(undefined);
const echec = (erreur: ErreurComptes): { ok: false; erreur: ErreurComptes } => ({ ok: false, erreur });

function estDoublon(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

const REPLI_IDENTIFIANT: Record<RoleEtablissement, string> = {
  DIRECTION: "direction",
  VIE_SCOLAIRE: "viescolaire",
  ENSEIGNANT: "enseignant",
  ELEVE: "eleve",
  PARENT: "parent",
};

// Les identifiants sont uniques sur toute la plateforme (ils servent à la
// connexion) : la recherche des identifiants déjà pris ne peut donc pas se
// limiter à l'établissement. Elle ne renvoie que des identifiants, rien d'autre.
async function identifiantsLibres(personnes: { nom: string; prenom?: string | null }[], repli: string) {
  const bases = [...new Set(personnes.map((p) => baseIdentifiant(p, repli)))];
  const pris = await prisma.user.findMany({
    where: { OR: bases.map((base) => ({ identifiant: { startsWith: base } })) },
    select: { identifiant: true },
  });
  return genererIdentifiants(personnes, pris.map((u) => u.identifiant!), repli);
}

/** Langue donnée aux comptes créés : celle de l'établissement (chacun la change ensuite). */
async function langueDe(etablissementId: string) {
  const etablissement = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { langueDefaut: true } });
  return etablissement?.langueDefaut ?? "FR";
}

const motDePassePour = (role: RoleEtablissement) => (role === "ELEVE" ? genererCodeProvisoire() : genererMotDePasseProvisoire());

// ───────────────────────────────────────────────
//  Lecture
// ───────────────────────────────────────────────

export function listerComptes(etablissementId: string, role: RoleEtablissement) {
  return prisma.user.findMany({
    where: { etablissementId, role },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: {
      id: true,
      nom: true,
      prenom: true,
      email: true,
      identifiant: true,
      statut: true,
      derniereConnexionLe: true,
      classe: { select: { id: true, nom: true } },
      _count: { select: { enfants: true, parents: true } },
    },
  });
}

export function listerElevesDeLaClasse(etablissementId: string, classeId: string) {
  return prisma.user.findMany({
    where: { etablissementId, role: "ELEVE", classeId },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: { id: true, nom: true, prenom: true, identifiant: true, email: true, statut: true, derniereConnexionLe: true, delegue: true },
  });
}

/** Nomme un élève de l'établissement délégué de sa classe, ou lui retire ce rôle. Une classe peut en avoir plusieurs. */
export async function definirDelegue(etablissementId: string, eleveId: string, delegue: boolean): Promise<Resultat> {
  const { count } = await prisma.user.updateMany({ where: { id: eleveId, etablissementId, role: "ELEVE", classeId: { not: null } }, data: { delegue } });
  return count ? OK : echec("introuvable");
}

export function compterComptes(etablissementId: string) {
  return prisma.user.groupBy({ by: ["role"], where: { etablissementId }, _count: true });
}

export function lireCompte(etablissementId: string, id: string) {
  return prisma.user.findFirst({
    where: { id, etablissementId },
    select: {
      id: true,
      nom: true,
      prenom: true,
      nomAr: true,
      prenomAr: true,
      email: true,
      identifiant: true,
      role: true,
      statut: true,
      derniereConnexionLe: true,
      isDemo: true,
      classeId: true,
      classe: { select: { nom: true } },
      // Liens d'un parent vers ses enfants, et d'un élève vers ses parents.
      enfants: { select: { id: true, lien: true, eleve: { select: { id: true, nom: true, prenom: true, classe: { select: { nom: true } } } } } },
      parents: { select: { id: true, lien: true, parent: { select: { id: true, nom: true, prenom: true, email: true, identifiant: true } } } },
    },
  });
}

// ───────────────────────────────────────────────
//  Création
// ───────────────────────────────────────────────

export type NouveauCompte = {
  role: RoleEtablissement;
  nom: string;
  prenom: string | null;
  nomAr: string | null;
  prenomAr: string | null;
  /** Sans adresse, un identifiant de connexion est attribué. */
  email: string | null;
  /** Obligatoire pour un élève, ignorée pour les autres rôles. */
  classeId: string | null;
};

async function classeDeLEtablissement(etablissementId: string, classeId: string | null) {
  if (!classeId) return null;
  return prisma.classe.findFirst({ where: { id: classeId, etablissementId }, select: { id: true } });
}

export async function creerCompte(etablissementId: string, compte: NouveauCompte): Promise<Resultat<Acces>> {
  const creation = await creerCompteAvecId(etablissementId, compte);
  return creation.ok ? reussi(creation.valeur.acces) : creation;
}

async function creerCompteAvecId(
  etablissementId: string,
  compte: NouveauCompte
): Promise<Resultat<{ id: string; acces: Acces }>> {
  let classeId: string | null = null;
  if (compte.role === "ELEVE") {
    if (!compte.classeId) return echec("classeObligatoire");
    const classe = await classeDeLEtablissement(etablissementId, compte.classeId);
    if (!classe) return echec("classeInvalide");
    classeId = classe.id;
  }
  if (compte.email && (await prisma.user.findUnique({ where: { email: compte.email }, select: { id: true } }))) {
    return echec("emailUtilise");
  }

  const motDePasse = motDePassePour(compte.role);
  const [hash, langue] = await Promise.all([hacher(motDePasse), langueDe(etablissementId)]);

  // Deux créations simultanées peuvent viser le même identifiant : on retente.
  for (let essai = 0; ; essai++) {
    const identifiant = compte.email ? null : (await identifiantsLibres([compte], REPLI_IDENTIFIANT[compte.role]))[0];
    try {
      const cree = await prisma.user.create({
        select: { id: true },
        data: {
          etablissementId,
          role: compte.role,
          nom: compte.nom,
          prenom: compte.prenom,
          nomAr: compte.nomAr,
          prenomAr: compte.prenomAr,
          email: compte.email,
          identifiant,
          classeId,
          langue,
          motDePasse: hash,
          doitChangerMdp: true,
        },
      });
      return reussi({
        id: cree.id,
        acces: { nomComplet: formaterNomComplet(compte), connexion: compte.email ?? identifiant!, motDePasse, email: compte.email },
      });
    } catch (e) {
      if (!estDoublon(e)) throw e;
      if (compte.email || essai >= 2) return echec("emailUtilise");
    }
  }
}

/** Crée un compte élève par ligne, dans une classe. Tout ou rien. */
export async function importerEleves(
  etablissementId: string,
  classeId: string,
  lignes: LigneImport[]
): Promise<Resultat<Acces[]>> {
  if (lignes.length === 0) return echec("importVide");
  const classe = await classeDeLEtablissement(etablissementId, classeId);
  if (!classe) return echec("classeInvalide");

  const langue = await langueDe(etablissementId);
  const identifiants = await identifiantsLibres(lignes, REPLI_IDENTIFIANT.ELEVE);
  const comptes = await Promise.all(
    lignes.map(async (ligne, i) => {
      const motDePasse = genererCodeProvisoire();
      return { ligne, identifiant: identifiants[i], motDePasse, hash: await hacher(motDePasse) };
    })
  );

  try {
    await prisma.user.createMany({
      data: comptes.map(({ ligne, identifiant, hash }) => ({
        etablissementId,
        role: "ELEVE" as const,
        classeId: classe.id,
        ...ligne,
        identifiant,
        langue,
        motDePasse: hash,
        doitChangerMdp: true,
      })),
    });
  } catch (e) {
    // Identifiant pris entre-temps : rien n'a été créé, l'import peut être relancé.
    if (estDoublon(e)) return echec("importFichier");
    throw e;
  }
  return reussi(comptes.map((c) => ({ nomComplet: formaterNomComplet(c.ligne), connexion: c.identifiant, motDePasse: c.motDePasse })));
}

// ───────────────────────────────────────────────
//  Imports de la mise en route
// ───────────────────────────────────────────────
// Les fichiers sont lus et contrôlés par lib/import-regles.ts, à partir des
// classes, matières et élèves de CET établissement (fonctions `connus…`
// ci-dessous) : un fichier ne peut désigner que ce qui lui appartient.

/** Classes de l'année en cours et matières : ce qu'un fichier de professeurs peut citer. */
export async function connusPourEnseignants(etablissementId: string) {
  const [annee, matieres] = await Promise.all([
    prisma.anneeScolaire.findFirst({ where: { etablissementId, courante: true }, select: { id: true } }),
    prisma.matiere.findMany({ where: { etablissementId }, orderBy: { nom: "asc" }, select: { id: true, code: true, nom: true, nomAr: true } }),
  ]);
  const classes = annee
    ? await prisma.classe.findMany({ where: { etablissementId, anneeScolaireId: annee.id }, orderBy: { nom: "asc" }, select: { id: true, nom: true } })
    : [];
  return { anneeCourante: !!annee, classes, matieres };
}

/** Élèves de l'établissement : ce qu'un fichier de parents peut citer. */
export async function connusPourParents(etablissementId: string) {
  const eleves = await prisma.user.findMany({
    where: { etablissementId, role: "ELEVE" },
    orderBy: [{ classe: { nom: "asc" } }, { nom: "asc" }, { prenom: "asc" }],
    select: { id: true, identifiant: true, email: true, nom: true, prenom: true, classe: { select: { nom: true } } },
  });
  return { eleves: eleves.map(({ classe, ...e }) => ({ ...e, classe: classe?.nom ?? null })) };
}

/** Adresses déjà prises parmi celles d'un fichier (sur toute la plateforme : l'adresse sert à la connexion). */
export async function emailsDejaPris(emails: string[]): Promise<string[]> {
  if (emails.length === 0) return [];
  const pris = await prisma.user.findMany({ where: { email: { in: emails } }, select: { email: true } });
  return pris.map((u) => u.email!);
}

/**
 * Crée un compte par professeur et l'affecte à ses classes et matières. Tout
 * ou rien. Chaque classe et chaque matière est revérifiée contre l'établissement.
 */
export async function importerEnseignants(etablissementId: string, lignes: EnseignantImporte[]): Promise<Resultat<Acces[]>> {
  if (lignes.length === 0) return echec("importVide");

  const classeIds = [...new Set(lignes.flatMap((l) => l.affectations.map((a) => a.classeId)))];
  const matiereIds = [...new Set(lignes.flatMap((l) => l.affectations.map((a) => a.matiereId)))];
  const [classes, matieres, langue] = await Promise.all([
    prisma.classe.count({ where: { etablissementId, id: { in: classeIds } } }),
    prisma.matiere.count({ where: { etablissementId, id: { in: matiereIds } } }),
    langueDe(etablissementId),
  ]);
  if (classes !== classeIds.length) return echec("classeInvalide");
  if (matieres !== matiereIds.length) return echec("introuvable");

  const sansEmail = lignes.filter((l) => !l.email);
  const identifiants = await identifiantsLibres(sansEmail, REPLI_IDENTIFIANT.ENSEIGNANT);
  const comptes = await Promise.all(
    lignes.map(async (ligne) => {
      const motDePasse = genererMotDePasseProvisoire();
      const identifiant = ligne.email ? null : identifiants[sansEmail.indexOf(ligne)];
      return { ligne, identifiant, motDePasse, hash: await hacher(motDePasse) };
    })
  );

  // Deux insertions groupées dans une transaction : cent créations une à une
  // dépassaient le délai d'une transaction (5 s).
  const avecId = comptes.map((c) => ({ ...c, id: randomUUID() }));
  try {
    await prisma.$transaction([
      prisma.user.createMany({
        data: avecId.map(({ id, ligne: { affectations: _a, ...identite }, identifiant, hash }) => ({
          id,
          etablissementId,
          role: "ENSEIGNANT" as const,
          ...identite,
          identifiant,
          langue,
          motDePasse: hash,
          doitChangerMdp: true,
        })),
      }),
      prisma.enseignement.createMany({
        data: avecId.flatMap(({ id, ligne }) => ligne.affectations.map((a) => ({ ...a, enseignantId: id }))),
      }),
    ]);
  } catch (e) {
    // Adresse ou identifiant pris entre-temps : rien n'a été créé.
    if (estDoublon(e)) return echec("emailUtilise");
    throw e;
  }
  return reussi(
    comptes.map((c) => ({ nomComplet: formaterNomComplet(c.ligne), connexion: c.ligne.email ?? c.identifiant!, motDePasse: c.motDePasse, email: c.ligne.email }))
  );
}

/**
 * Crée un compte par parent et le relie à ses enfants. Tout ou rien. Chaque
 * enfant est revérifié : un élève de cet établissement, et de lui seul.
 */
export async function importerParents(etablissementId: string, lignes: ParentImporte[]): Promise<Resultat<Acces[]>> {
  if (lignes.length === 0) return echec("importVide");

  const eleveIds = [...new Set(lignes.flatMap((l) => l.eleveIds))];
  const [eleves, langue] = await Promise.all([
    prisma.user.count({ where: { etablissementId, role: "ELEVE", id: { in: eleveIds } } }),
    langueDe(etablissementId),
  ]);
  if (eleves !== eleveIds.length || lignes.some((l) => l.eleveIds.length === 0)) return echec("pasUnEleve");

  const sansEmail = lignes.filter((l) => !l.email);
  const identifiants = await identifiantsLibres(sansEmail, REPLI_IDENTIFIANT.PARENT);
  const comptes = await Promise.all(
    lignes.map(async (ligne) => {
      const motDePasse = genererMotDePasseProvisoire();
      const identifiant = ligne.email ? null : identifiants[sansEmail.indexOf(ligne)];
      return { ligne, identifiant, motDePasse, hash: await hacher(motDePasse) };
    })
  );

  const avecId = comptes.map((c) => ({ ...c, id: randomUUID() }));
  try {
    await prisma.$transaction([
      prisma.user.createMany({
        data: avecId.map(({ id, ligne: { eleveIds: _e, lien: _l, ...identite }, identifiant, hash }) => ({
          id,
          etablissementId,
          role: "PARENT" as const,
          ...identite,
          identifiant,
          langue,
          motDePasse: hash,
          doitChangerMdp: true,
        })),
      }),
      prisma.lienParentEleve.createMany({
        data: avecId.flatMap(({ id, ligne }) => ligne.eleveIds.map((eleveId) => ({ parentId: id, eleveId, lien: ligne.lien }))),
      }),
    ]);
  } catch (e) {
    if (estDoublon(e)) return echec("emailUtilise");
    throw e;
  }
  return reussi(
    comptes.map((c) => ({ nomComplet: formaterNomComplet(c.ligne), connexion: c.ligne.email ?? c.identifiant!, motDePasse: c.motDePasse, email: c.ligne.email }))
  );
}

// ───────────────────────────────────────────────
//  Modification
// ───────────────────────────────────────────────

async function compteCible(etablissementId: string, id: string) {
  return prisma.user.findFirst({
    where: { id, etablissementId },
    select: { id: true, role: true, nom: true, prenom: true, email: true, identifiant: true, derniereConnexionLe: true },
  });
}

export async function modifierCompte(
  etablissementId: string,
  id: string,
  donnees: Omit<NouveauCompte, "role">
): Promise<Resultat> {
  const compte = await compteCible(etablissementId, id);
  if (!compte) return echec("introuvable");

  let classeId: string | null = null;
  if (compte.role === "ELEVE") {
    if (!donnees.classeId) return echec("classeObligatoire");
    const classe = await classeDeLEtablissement(etablissementId, donnees.classeId);
    if (!classe) return echec("classeInvalide");
    classeId = classe.id;
  }
  // Retirer l'adresse d'un compte qui n'a pas d'identifiant le rendrait inutilisable.
  if (!donnees.email && !compte.identifiant) return echec("emailInvalide");

  try {
    await prisma.user.update({
      where: { id: compte.id },
      data: {
        nom: donnees.nom,
        prenom: donnees.prenom,
        nomAr: donnees.nomAr,
        prenomAr: donnees.prenomAr,
        email: donnees.email,
        classeId,
      },
    });
  } catch (e) {
    if (estDoublon(e)) return echec("emailUtilise");
    throw e;
  }
  return OK;
}

/** Suspendre ferme aussi les sessions ouvertes. On ne se suspend pas soi-même. */
export async function changerStatut(
  etablissementId: string,
  acteurId: string,
  id: string,
  statut: StatutCompte
): Promise<Resultat> {
  if (id === acteurId) return echec("soiMeme");
  const compte = await compteCible(etablissementId, id);
  if (!compte) return echec("introuvable");

  await prisma.user.update({
    where: { id: compte.id },
    data: { statut, ...(statut === "SUSPENDU" ? { sessionsRevoqueesLe: new Date() } : {}) },
  });
  return OK;
}

/** Nouveau mot de passe provisoire ; les sessions ouvertes sont fermées. */
export async function reinitialiserMotDePasse(
  etablissementId: string,
  acteurId: string,
  id: string
): Promise<Resultat<Acces>> {
  if (id === acteurId) return echec("soiMeme");
  const compte = await compteCible(etablissementId, id);
  if (!compte) return echec("introuvable");

  const motDePasse = motDePassePour(compte.role as RoleEtablissement);
  await prisma.user.update({
    where: { id: compte.id },
    data: { motDePasse: await hacher(motDePasse), doitChangerMdp: true, sessionsRevoqueesLe: new Date() },
  });
  return reussi({
    nomComplet: formaterNomComplet(compte),
    connexion: compte.email ?? compte.identifiant ?? "",
    motDePasse,
    email: compte.email,
  });
}

/**
 * Réinitialisation par la vie scolaire : seulement les comptes des élèves et
 * des parents. Les comptes du personnel relèvent de la direction.
 */
export async function reinitialiserParVieScolaire(etablissementId: string, acteurId: string, id: string): Promise<Resultat<Acces>> {
  const compte = await compteCible(etablissementId, id);
  if (!compte || (compte.role !== "ELEVE" && compte.role !== "PARENT")) return echec("introuvable");
  return reinitialiserMotDePasse(etablissementId, acteurId, id);
}

/**
 * Réinitialisation par un enseignant : seulement les élèves d'une classe où
 * il enseigne. Ni les parents, ni les élèves des autres classes.
 */
export async function reinitialiserParEnseignant(etablissementId: string, enseignantId: string, id: string): Promise<Resultat<Acces>> {
  const eleve = await prisma.user.findFirst({
    where: { id, etablissementId, role: "ELEVE", classe: { enseignements: { some: { enseignantId } } } },
    select: { id: true },
  });
  if (!eleve) return echec("introuvable");
  return reinitialiserMotDePasse(etablissementId, enseignantId, id);
}

/** Les élèves des classes de l'enseignant (année en cours), rangés par classe. */
export function listerElevesDeLEnseignant(etablissementId: string, enseignantId: string) {
  return prisma.classe.findMany({
    where: { etablissementId, anneeScolaire: { courante: true }, enseignements: { some: { enseignantId } } },
    orderBy: { nom: "asc" },
    select: {
      id: true,
      nom: true,
      eleves: {
        where: { role: "ELEVE" },
        orderBy: [{ nom: "asc" }, { prenom: "asc" }],
        select: { id: true, nom: true, prenom: true, email: true, identifiant: true, statut: true, derniereConnexionLe: true },
      },
    },
  });
}

/** Élèves et parents de l'établissement, pour la vie scolaire. */
export function listerPourVieScolaire(etablissementId: string, role: "ELEVE" | "PARENT") {
  return prisma.user.findMany({
    where: { etablissementId, role },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    take: 500,
    select: {
      id: true,
      nom: true,
      prenom: true,
      email: true,
      identifiant: true,
      statut: true,
      derniereConnexionLe: true,
      classe: { select: { nom: true } },
      enfants: { select: { eleve: { select: { nom: true, prenom: true, classe: { select: { nom: true } } } } } },
    },
  });
}

export const CIBLES_ACCES = ["ELEVES", "PARENTS", "ENSEIGNANTS"] as const;
export type CibleAcces = (typeof CIBLES_ACCES)[number];

export function estCibleAcces(valeur: unknown): valeur is CibleAcces {
  return typeof valeur === "string" && (CIBLES_ACCES as readonly string[]).includes(valeur);
}

/** Comptes vises par une remise d'identifiants en masse, et combien ne se sont jamais connectés. */
export async function compterAccesARemettre(etablissementId: string, cible: CibleAcces, classeId: string | null) {
  const comptes = await comptesDeLaCible(etablissementId, cible, classeId);
  if (!comptes) return null;
  return { total: comptes.length, jamaisConnectes: comptes.filter((u) => !u.derniereConnexionLe).length };
}

async function comptesDeLaCible(etablissementId: string, cible: CibleAcces, classeId: string | null) {
  const select = { id: true, nom: true, prenom: true, email: true, identifiant: true, derniereConnexionLe: true } as const;
  const tri = [{ nom: "asc" as const }, { prenom: "asc" as const }];
  if (cible === "ENSEIGNANTS") {
    return prisma.user.findMany({ where: { etablissementId, role: "ENSEIGNANT", statut: "ACTIF", isDemo: false }, orderBy: tri, select });
  }
  const classe = await classeDeLEtablissement(etablissementId, classeId);
  if (!classe) return null;
  return prisma.user.findMany({
    where:
      cible === "ELEVES"
        ? { etablissementId, role: "ELEVE", statut: "ACTIF", isDemo: false, classeId: classe.id }
        : { etablissementId, role: "PARENT", statut: "ACTIF", isDemo: false, enfants: { some: { eleve: { etablissementId, classeId: classe.id } } } },
    orderBy: tri,
    select,
  });
}

/**
 * Identifiants d'une classe entière (ses élèves ou leurs parents), ou de tous
 * les professeurs : un nouveau mot de passe provisoire pour chacun, à changer
 * à la première connexion. Par défaut, seulement les comptes qui ne se sont
 * jamais connectés : un compte déjà utilisé garde son mot de passe, sauf si
 * `tous` est demandé. Les sessions ouvertes des comptes réinitialisés sont fermées.
 */
export async function genererAccesEnMasse(
  etablissementId: string,
  acteurId: string,
  { cible, classeId, tous }: { cible: CibleAcces; classeId: string | null; tous: boolean }
): Promise<Resultat<Acces[]>> {
  const vises = await comptesDeLaCible(etablissementId, cible, classeId);
  if (!vises) return echec("classeInvalide");
  const comptes = vises.filter((u) => u.id !== acteurId && (tous || !u.derniereConnexionLe));
  if (comptes.length === 0) return echec("aucunAcces");

  const nouveaux = await Promise.all(
    comptes.map(async (compte) => {
      const motDePasse = cible === "ELEVES" ? genererCodeProvisoire() : genererMotDePasseProvisoire();
      return { compte, motDePasse, hash: await hacher(motDePasse) };
    })
  );
  const maintenant = new Date();
  // Une mise à jour par compte (chaque mot de passe est différent) : le délai
  // par défaut d'une transaction (5 s) ne suffit pas pour cent comptes.
  await prisma.$transaction(
    async (tx) => {
      for (const { compte, hash } of nouveaux) {
        await tx.user.update({ where: { id: compte.id }, data: { motDePasse: hash, doitChangerMdp: true, sessionsRevoqueesLe: maintenant } });
      }
    },
    { timeout: 120_000, maxWait: 10_000 }
  );
  // Première remise d'identifiants : dernière étape de la mise en route.
  await prisma.etablissement.updateMany({ where: { id: etablissementId, identifiantsDistribuesLe: null }, data: { identifiantsDistribuesLe: maintenant } });

  return reussi(
    nouveaux.map(({ compte, motDePasse }) => ({
      nomComplet: formaterNomComplet(compte),
      connexion: compte.email ?? compte.identifiant ?? "",
      motDePasse,
      email: compte.email,
    }))
  );
}

/**
 * Seul un compte qui ne s'est jamais connecté se supprime : une erreur de
 * saisie ou d'import. Un compte utilisé se suspend, ses données restent.
 */
export async function supprimerCompte(etablissementId: string, acteurId: string, id: string): Promise<Resultat> {
  if (id === acteurId) return echec("soiMeme");
  const compte = await compteCible(etablissementId, id);
  if (!compte) return echec("introuvable");
  if (compte.derniereConnexionLe) return echec("compteDejaUtilise");

  await prisma.user.delete({ where: { id: compte.id } });
  return OK;
}

// ───────────────────────────────────────────────
//  Liens parent ↔ élève
// ───────────────────────────────────────────────

/** Le parent et l'élève doivent tous deux appartenir à l'établissement. */
export async function lierParent(
  etablissementId: string,
  { parentId, eleveId, lien }: { parentId: string; eleveId: string; lien: string | null }
): Promise<Resultat> {
  const [parent, eleve] = await Promise.all([compteCible(etablissementId, parentId), compteCible(etablissementId, eleveId)]);
  if (!parent || !eleve) return echec("introuvable");
  if (parent.role !== "PARENT") return echec("pasUnParent");
  if (eleve.role !== "ELEVE") return echec("pasUnEleve");

  try {
    await prisma.lienParentEleve.create({ data: { parentId: parent.id, eleveId: eleve.id, lien } });
  } catch (e) {
    if (estDoublon(e)) return echec("lienExistant");
    throw e;
  }
  return OK;
}

export async function delierParent(etablissementId: string, lienId: string): Promise<Resultat> {
  const { count } = await prisma.lienParentEleve.deleteMany({
    where: { id: lienId, parent: { etablissementId }, eleve: { etablissementId } },
  });
  return count ? OK : echec("introuvable");
}

/** Crée le compte d'un parent et le lie à l'élève, en une fois. */
export async function creerParentDe(
  etablissementId: string,
  eleveId: string,
  parent: Omit<NouveauCompte, "role" | "classeId">,
  lien: string | null
): Promise<Resultat<Acces>> {
  const eleve = await compteCible(etablissementId, eleveId);
  if (!eleve) return echec("introuvable");
  if (eleve.role !== "ELEVE") return echec("pasUnEleve");

  const creation = await creerCompteAvecId(etablissementId, { ...parent, role: "PARENT", classeId: null });
  if (!creation.ok) return creation;
  await prisma.lienParentEleve.create({ data: { parentId: creation.valeur.id, eleveId: eleve.id, lien } });
  return reussi(creation.valeur.acces);
}

/**
 * Crée un compte parent pour chaque élève de la classe qui n'en a aucun, et le
 * lie à cet élève. Le parent porte le nom de famille de l'élève ; la direction
 * le corrige ensuite sur sa fiche. Tout ou rien.
 */
export async function creerParentsManquants(etablissementId: string, classeId: string): Promise<Resultat<Acces[]>> {
  const classe = await classeDeLEtablissement(etablissementId, classeId);
  if (!classe) return echec("classeInvalide");

  const eleves = await prisma.user.findMany({
    where: { etablissementId, classeId: classe.id, role: "ELEVE", parents: { none: {} } },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: { id: true, nom: true, prenom: true, nomAr: true },
  });
  if (eleves.length === 0) return echec("aucunParentManquant");

  const langue = await langueDe(etablissementId);
  const identifiants = await identifiantsLibres(eleves.map((e) => ({ nom: e.nom })), REPLI_IDENTIFIANT.PARENT);
  const comptes = await Promise.all(
    eleves.map(async (eleve, i) => {
      const motDePasse = genererMotDePasseProvisoire();
      return { eleve, identifiant: identifiants[i], motDePasse, hash: await hacher(motDePasse) };
    })
  );

  const avecId = comptes.map((c) => ({ ...c, id: randomUUID() }));
  try {
    await prisma.$transaction([
      prisma.user.createMany({
        data: avecId.map(({ id, eleve, identifiant, hash }) => ({
          id,
          etablissementId,
          role: "PARENT" as const,
          nom: eleve.nom,
          nomAr: eleve.nomAr,
          identifiant,
          langue,
          motDePasse: hash,
          doitChangerMdp: true,
        })),
      }),
      prisma.lienParentEleve.createMany({ data: avecId.map(({ id, eleve }) => ({ parentId: id, eleveId: eleve.id })) }),
    ]);
  } catch (e) {
    // Identifiant pris entre-temps : rien n'a été créé, l'opération peut être relancée.
    if (estDoublon(e)) return echec("importFichier");
    throw e;
  }
  // Le nom affiché est celui de l'élève : c'est à sa famille que l'accès est remis.
  return reussi(comptes.map((c) => ({ nomComplet: formaterNomComplet(c.eleve), connexion: c.identifiant, motDePasse: c.motDePasse })));
}
