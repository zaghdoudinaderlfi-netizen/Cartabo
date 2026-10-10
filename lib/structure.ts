import "server-only";
import { Prisma } from "@prisma/client";
import { calculatriceParDefaut } from "./amenagements-regles";
import { prisma } from "./prisma";
import { MATIERES_COURANTES, NIVEAUX_TUNISIE, SECTIONS_TUNISIE } from "./referentiel-tunisie";
import {
  libelleAnnee,
  trimestresParDefaut,
  validerAnnee,
  validerPeriode,
  type ErreurStructure,
} from "./structure-regles";

// Structure d'un établissement : années, périodes, niveaux, sections, classes,
// matières, coefficients et enseignements.
//
// Règle d'isolement : chaque fonction reçoit l'établissement de l'appelant
// (lib/acces.ts, jamais une valeur venue du navigateur) et ne lit ni n'écrit
// rien hors de lui. Tout identifiant reçu en paramètre est revérifié contre cet
// établissement avant usage : un identifiant d'une autre école répond
// « introuvable », comme s'il n'existait pas.
// Vérifié par tests/structure-isolement.test.ts.

export type Resultat = { ok: true } | { ok: false; erreur: ErreurStructure };

const OK: Resultat = { ok: true };
const echec = (erreur: ErreurStructure): Resultat => ({ ok: false, erreur });

function estDoublon(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

// ───────────────────────────────────────────────
//  Établissement
// ───────────────────────────────────────────────

export function lireEtablissement(etablissementId: string) {
  return prisma.etablissement.findUnique({
    where: { id: etablissementId },
    select: { id: true, nom: true, nomAr: true, type: true, ville: true, logoUrl: true },
  });
}

export async function modifierEtablissement(
  etablissementId: string,
  donnees: { nom: string; nomAr: string | null; ville: string }
): Promise<Resultat> {
  await prisma.etablissement.update({ where: { id: etablissementId }, data: donnees });
  return OK;
}

// ───────────────────────────────────────────────
//  Années scolaires et périodes
// ───────────────────────────────────────────────

export function listerAnnees(etablissementId: string) {
  return prisma.anneeScolaire.findMany({
    where: { etablissementId },
    orderBy: { dateDebut: "desc" },
    include: { periodes: { orderBy: { ordre: "asc" } }, _count: { select: { classes: true } } },
  });
}

export function anneeCourante(etablissementId: string) {
  return prisma.anneeScolaire.findFirst({ where: { etablissementId, courante: true } });
}

/** Crée l'année et ses trois trimestres. La première année devient l'année courante. */
export async function creerAnneeScolaire(
  etablissementId: string,
  { dateDebut, dateFin }: { dateDebut: Date; dateFin: Date }
): Promise<Resultat> {
  const erreur = validerAnnee(dateDebut, dateFin);
  if (erreur) return echec(erreur);

  const libelle = libelleAnnee(dateDebut, dateFin);
  try {
    await prisma.$transaction(async (tx) => {
      const premiere = (await tx.anneeScolaire.count({ where: { etablissementId } })) === 0;
      await tx.anneeScolaire.create({
        data: {
          etablissementId,
          libelle,
          dateDebut,
          dateFin,
          courante: premiere,
          periodes: { create: trimestresParDefaut(dateDebut, dateFin) },
        },
      });
    });
  } catch (e) {
    if (estDoublon(e)) return echec("anneeExistante");
    throw e;
  }
  return OK;
}

/** Une seule année courante par établissement. */
export async function definirAnneeCourante(etablissementId: string, anneeId: string): Promise<Resultat> {
  const annee = await prisma.anneeScolaire.findFirst({ where: { id: anneeId, etablissementId }, select: { id: true } });
  if (!annee) return echec("introuvable");

  await prisma.$transaction([
    prisma.anneeScolaire.updateMany({ where: { etablissementId, courante: true }, data: { courante: false } }),
    prisma.anneeScolaire.update({ where: { id: annee.id }, data: { courante: true } }),
  ]);
  return OK;
}

export async function supprimerAnneeScolaire(etablissementId: string, anneeId: string): Promise<Resultat> {
  const annee = await prisma.anneeScolaire.findFirst({
    where: { id: anneeId, etablissementId },
    select: { id: true, _count: { select: { classes: true } } },
  });
  if (!annee) return echec("introuvable");
  if (annee._count.classes > 0) return echec("anneeAvecClasses");

  await prisma.anneeScolaire.delete({ where: { id: annee.id } });
  return OK;
}

export async function modifierPeriode(
  etablissementId: string,
  periodeId: string,
  { dateDebut, dateFin }: { dateDebut: Date; dateFin: Date }
): Promise<Resultat> {
  const periode = await prisma.periode.findFirst({
    where: { id: periodeId, anneeScolaire: { etablissementId } },
    include: { anneeScolaire: { include: { periodes: true } } },
  });
  if (!periode) return echec("introuvable");
  if (periode.cloturee) return echec("periodeCloturee");

  const autres = periode.anneeScolaire.periodes.filter((p) => p.id !== periode.id);
  const erreur = validerPeriode({ dateDebut, dateFin }, periode.anneeScolaire, autres);
  if (erreur) return echec(erreur);

  await prisma.periode.update({ where: { id: periode.id }, data: { dateDebut, dateFin } });
  return OK;
}

// ───────────────────────────────────────────────
//  Niveaux et sections (ouverts depuis le référentiel)
// ───────────────────────────────────────────────

export function listerNiveaux(etablissementId: string) {
  return prisma.niveau.findMany({
    where: { etablissementId },
    orderBy: { ordre: "asc" },
    include: { _count: { select: { classes: true } } },
  });
}

export function listerSections(etablissementId: string) {
  return prisma.section.findMany({
    where: { etablissementId },
    orderBy: { ordre: "asc" },
    include: { _count: { select: { classes: true } } },
  });
}

/**
 * Aligne les niveaux ouverts sur la liste de codes du référentiel. Un niveau
 * qui a des classes ne peut pas être fermé : rien n'est alors modifié.
 * Fermer un niveau efface ses coefficients.
 */
export async function definirNiveauxOuverts(etablissementId: string, codes: string[]): Promise<Resultat> {
  const voulus = NIVEAUX_TUNISIE.filter((n) => codes.includes(n.code));
  const existants = await listerNiveaux(etablissementId);

  const aFermer = existants.filter((n) => !voulus.some((v) => v.code === n.code));
  if (aFermer.some((n) => n._count.classes > 0)) return echec("niveauAvecClasses");
  const aOuvrir = voulus.filter((v) => !existants.some((n) => n.code === v.code));

  await prisma.$transaction([
    prisma.niveau.deleteMany({ where: { etablissementId, id: { in: aFermer.map((n) => n.id) } } }),
    prisma.niveau.createMany({ data: aOuvrir.map((n) => ({ etablissementId, ...n })), skipDuplicates: true }),
  ]);
  return OK;
}

/** Même principe que les niveaux, pour les sections du secondaire. */
export async function definirSectionsOuvertes(etablissementId: string, codes: string[]): Promise<Resultat> {
  const voulues = SECTIONS_TUNISIE.filter((s) => codes.includes(s.code));
  const existantes = await listerSections(etablissementId);

  const aFermer = existantes.filter((s) => !voulues.some((v) => v.code === s.code));
  if (aFermer.some((s) => s._count.classes > 0)) return echec("sectionAvecClasses");
  const aOuvrir = voulues.filter((v) => !existantes.some((s) => s.code === v.code));

  await prisma.$transaction([
    prisma.section.deleteMany({ where: { etablissementId, id: { in: aFermer.map((s) => s.id) } } }),
    prisma.section.createMany({ data: aOuvrir.map((s) => ({ etablissementId, ...s })), skipDuplicates: true }),
  ]);
  return OK;
}

// ───────────────────────────────────────────────
//  Classes
// ───────────────────────────────────────────────

export function listerClasses(etablissementId: string, anneeScolaireId: string) {
  return prisma.classe.findMany({
    where: { etablissementId, anneeScolaireId },
    orderBy: [{ niveau: { ordre: "asc" } }, { nom: "asc" }],
    include: {
      niveau: { select: { nom: true, nomAr: true, cycle: true } },
      section: { select: { nom: true, nomAr: true } },
      _count: { select: { eleves: true, enseignements: true } },
    },
  });
}

export function lireClasse(etablissementId: string, classeId: string) {
  return prisma.classe.findFirst({
    where: { id: classeId, etablissementId },
    include: {
      anneeScolaire: { select: { libelle: true } },
      niveau: { select: { nom: true, nomAr: true } },
      section: { select: { nom: true, nomAr: true } },
      enseignements: {
        orderBy: { matiere: { nom: "asc" } },
        include: {
          matiere: { select: { nom: true, nomAr: true } },
          enseignant: { select: { nom: true, prenom: true } },
        },
      },
      _count: { select: { eleves: true } },
    },
  });
}

export async function creerClasse(
  etablissementId: string,
  { anneeScolaireId, niveauId, sectionId, nom }: { anneeScolaireId: string; niveauId: string; sectionId: string | null; nom: string }
): Promise<Resultat> {
  const [annee, niveau, section] = await Promise.all([
    prisma.anneeScolaire.findFirst({ where: { id: anneeScolaireId, etablissementId }, select: { id: true } }),
    prisma.niveau.findFirst({ where: { id: niveauId, etablissementId }, select: { id: true, cycle: true } }),
    sectionId ? prisma.section.findFirst({ where: { id: sectionId, etablissementId }, select: { id: true } }) : null,
  ]);
  if (!annee || !niveau || (sectionId && !section)) return echec("introuvable");
  if (section && niveau.cycle !== "LYCEE") return echec("sectionHorsLycee");

  try {
    await prisma.classe.create({
      data: { etablissementId, anneeScolaireId: annee.id, niveauId: niveau.id, sectionId: section?.id ?? null, nom },
    });
  } catch (e) {
    if (estDoublon(e)) return echec("classeExistante");
    throw e;
  }
  return OK;
}

export async function renommerClasse(etablissementId: string, classeId: string, nom: string): Promise<Resultat> {
  try {
    const { count } = await prisma.classe.updateMany({ where: { id: classeId, etablissementId }, data: { nom } });
    return count ? OK : echec("introuvable");
  } catch (e) {
    if (estDoublon(e)) return echec("classeExistante");
    throw e;
  }
}

/** Une classe qui a des élèves ne se supprime pas. Ses enseignements partent avec elle. */
export async function supprimerClasse(etablissementId: string, classeId: string): Promise<Resultat> {
  const classe = await prisma.classe.findFirst({
    where: { id: classeId, etablissementId },
    select: { id: true, _count: { select: { eleves: true } } },
  });
  if (!classe) return echec("introuvable");
  if (classe._count.eleves > 0) return echec("classeAvecEleves");

  await prisma.classe.delete({ where: { id: classe.id } });
  return OK;
}

// ───────────────────────────────────────────────
//  Matières et coefficients
// ───────────────────────────────────────────────

export function listerMatieres(etablissementId: string) {
  return prisma.matiere.findMany({
    where: { etablissementId },
    orderBy: { nom: "asc" },
    include: { _count: { select: { enseignements: true, programmes: true } } },
  });
}

export async function creerMatiere(
  etablissementId: string,
  donnees: { code: string; nom: string; nomAr: string }
): Promise<Resultat> {
  try {
    await prisma.matiere.create({ data: { etablissementId, ...donnees, calculatrice: calculatriceParDefaut(donnees.code) } });
  } catch (e) {
    if (estDoublon(e)) return echec("matiereExistante");
    throw e;
  }
  return OK;
}

/** Le code d'une matière ne change pas : seuls ses deux noms se corrigent. */
export async function renommerMatiere(
  etablissementId: string,
  matiereId: string,
  noms: { nom: string; nomAr: string }
): Promise<Resultat> {
  const { count } = await prisma.matiere.updateMany({ where: { id: matiereId, etablissementId }, data: noms });
  return count ? OK : echec("introuvable");
}

/** Ajoute les matières courantes du référentiel qui manquent ; renvoie leur nombre. */
export async function ajouterMatieresCourantes(etablissementId: string): Promise<number> {
  const { count } = await prisma.matiere.createMany({
    data: MATIERES_COURANTES.map((m) => ({ etablissementId, ...m, calculatrice: calculatriceParDefaut(m.code) })),
    skipDuplicates: true,
  });
  return count;
}

/** Supprime la matière, ses coefficients et ses enseignements. Refusé si elle a des appels, des séances ou des évaluations. */
export async function supprimerMatiere(etablissementId: string, matiereId: string): Promise<Resultat> {
  const appels = await prisma.appel.count({ where: { matiereId, etablissementId } });
  if (appels > 0) return echec("matiereAvecAppels");
  const seances = await prisma.seance.count({ where: { matiereId, etablissementId } });
  if (seances > 0) return echec("matiereAvecSeances");
  const evaluations = await prisma.evaluation.count({ where: { matiereId, etablissementId } });
  if (evaluations > 0) return echec("matiereAvecEvaluations");

  const { count } = await prisma.matiere.deleteMany({ where: { id: matiereId, etablissementId } });
  return count ? OK : echec("introuvable");
}

/** Coefficients d'un niveau (et d'une section, ou sans section) : matiereId → coefficient. */
export async function lireProgramme(
  etablissementId: string,
  niveauId: string,
  sectionId: string | null
): Promise<Map<string, number>> {
  const lignes = await prisma.programme.findMany({
    where: { etablissementId, niveauId, sectionId },
    select: { matiereId: true, coefficient: true },
  });
  return new Map(lignes.map((l) => [l.matiereId, l.coefficient]));
}

/**
 * Remplace le programme d'un niveau (et d'une section). `coefficient: null`
 * retire la matière du programme. Une matière absente de la liste garde son
 * coefficient.
 */
export async function enregistrerProgramme(
  etablissementId: string,
  { niveauId, sectionId }: { niveauId: string; sectionId: string | null },
  lignes: { matiereId: string; coefficient: number | null }[]
): Promise<Resultat> {
  const [niveau, section, matieres] = await Promise.all([
    prisma.niveau.findFirst({ where: { id: niveauId, etablissementId }, select: { id: true, cycle: true } }),
    sectionId ? prisma.section.findFirst({ where: { id: sectionId, etablissementId }, select: { id: true } }) : null,
    prisma.matiere.findMany({
      where: { etablissementId, id: { in: lignes.map((l) => l.matiereId) } },
      select: { id: true },
    }),
  ]);
  if (!niveau || (sectionId && !section)) return echec("introuvable");
  if (section && niveau.cycle !== "LYCEE") return echec("sectionHorsLycee");
  if (new Set(lignes.map((l) => l.matiereId)).size !== matieres.length) return echec("introuvable");

  const cible = { etablissementId, niveauId: niveau.id, sectionId: section?.id ?? null };
  const aGarder = lignes.filter((l): l is { matiereId: string; coefficient: number } => l.coefficient !== null);

  // Suppression puis recréation : la contrainte d'unicité ne couvre pas les
  // lignes sans section (NULL), un upsert ne suffirait donc pas.
  await prisma.$transaction([
    prisma.programme.deleteMany({ where: { ...cible, matiereId: { in: lignes.map((l) => l.matiereId) } } }),
    prisma.programme.createMany({ data: aGarder.map((l) => ({ ...cible, ...l })) }),
  ]);
  return OK;
}

// ───────────────────────────────────────────────
//  Enseignements (qui enseigne quoi à quelle classe)
// ───────────────────────────────────────────────

export function listerEnseignants(etablissementId: string) {
  return prisma.user.findMany({
    where: { etablissementId, role: "ENSEIGNANT", statut: "ACTIF" },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: { id: true, nom: true, prenom: true },
  });
}

export async function ajouterEnseignement(
  etablissementId: string,
  { classeId, matiereId, enseignantId }: { classeId: string; matiereId: string; enseignantId: string }
): Promise<Resultat> {
  const [classe, matiere, enseignant] = await Promise.all([
    prisma.classe.findFirst({ where: { id: classeId, etablissementId }, select: { id: true } }),
    prisma.matiere.findFirst({ where: { id: matiereId, etablissementId }, select: { id: true } }),
    prisma.user.findFirst({
      where: { id: enseignantId, etablissementId, role: "ENSEIGNANT", statut: "ACTIF" },
      select: { id: true },
    }),
  ]);
  if (!classe || !matiere) return echec("introuvable");
  if (!enseignant) return echec("enseignantInvalide");

  try {
    await prisma.enseignement.create({
      data: { classeId: classe.id, matiereId: matiere.id, enseignantId: enseignant.id },
    });
  } catch (e) {
    if (estDoublon(e)) return echec("enseignementExistant");
    throw e;
  }
  return OK;
}

export async function retirerEnseignement(etablissementId: string, enseignementId: string): Promise<Resultat> {
  const { count } = await prisma.enseignement.deleteMany({
    where: { id: enseignementId, classe: { etablissementId } },
  });
  return count ? OK : echec("introuvable");
}
