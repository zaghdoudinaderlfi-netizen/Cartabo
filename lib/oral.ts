import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { choisirClasses } from "./ressources-regles";
import { GRILLES_MAX, criteresEnregistres, lireNiveaux, memesCriteres, noteDeLaGrille, type ErreurOral, type GrilleSaisie } from "./oral-regles";

// Suivi de l'oral : l'enseignant écrit une grille de critères pour une
// matière, évalue chaque élève des classes concernées (un niveau par critère)
// et publie la note sur 20 qui en découle. L'élève et ses parents ne voient
// que les oraux publiés.
//
// Règles vérifiées par tests/oral-acces.test.ts :
//  - formule : rien n'est lu ni écrit hors de « gestion + outils avancés » ;
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant ne voit que SES grilles et n'évalue que les
//    élèves actifs des classes de la grille où il enseigne la matière ; un
//    élève ne lit que ses oraux publiés, un parent ceux de ses enfants ;
//  - la note est toujours calculée ici, d'après les niveaux et la grille.

type Refus = { ok: false; erreur: ErreurOral };
type Resultat = { ok: true } | Refus;
const echec = (erreur: ErreurOral): Refus => ({ ok: false, erreur });

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;
const NOM = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;

/** Identifiant d'un nouveau critère. */
export const nouvelIdDeCritere = () => randomUUID().slice(0, 8);

function classesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  return prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: { matiere: MATIERE, classe: { select: { id: true, nom: true } } },
  });
}

// ── Enseignant ──────────────────────────────────────────────────────

/** Les grilles de l'enseignant pour une matière, les plus récentes d'abord. Null hors formule, ou s'il n'enseigne pas cette matière. */
export async function grillesDeLEnseignant(etablissementId: string, enseignantId: string, matiereId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, matiereId);
  if (enseignements.length === 0) return null;
  const grilles = await prisma.grilleOral.findMany({
    where: { etablissementId, enseignantId, matiereId },
    orderBy: { createdAt: "desc" },
    select: { id: true, titre: true, criteres: true, classes: { select: { classeId: true } }, evaluations: { where: { etablissementId }, select: { publieeLe: true } } },
  });
  return {
    matiere: enseignements[0].matiere,
    classes: enseignements.map((e) => e.classe),
    grilles: grilles.map(({ classes, evaluations, criteres, ...g }) => ({
      ...g,
      criteres: criteresEnregistres(criteres).length,
      classeIds: classes.map((c) => c.classeId),
      publiees: evaluations.filter((e) => e.publieeLe).length,
      brouillons: evaluations.filter((e) => !e.publieeLe).length,
    })),
  };
}

/** Écrit une grille, ou modifie celle dont l'identifiant est donné. Ses critères ne changent plus dès qu'un élève est évalué. */
export async function enregistrerGrille(etablissementId: string, enseignantId: string, saisie: GrilleSaisie & { id: string | null; matiereId: string; classeIds: string[] }): Promise<{ ok: true; grilleId: string } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, saisie.matiereId);
  if (enseignements.length === 0) return echec("introuvable");
  const choix = choisirClasses(saisie.classeIds, enseignements.map((e) => e.classe.id));
  if ("erreur" in choix) return echec("classeInconnue");
  const classes = choix.classeIds.map((classeId) => ({ classeId }));
  const donnees = { titre: saisie.titre, consigne: saisie.consigne, criteres: saisie.criteres };
  const where = { etablissementId, enseignantId, matiereId: saisie.matiereId };

  if (saisie.id) {
    const existante = await prisma.grilleOral.findFirst({ where: { id: saisie.id, ...where }, select: { id: true, criteres: true, _count: { select: { evaluations: true } } } });
    if (!existante) return echec("introuvable");
    if (existante._count.evaluations > 0 && !memesCriteres(criteresEnregistres(existante.criteres), saisie.criteres)) return echec("criteresFiges");
    await prisma.$transaction([prisma.grilleOralClasse.deleteMany({ where: { grilleId: existante.id } }), prisma.grilleOral.update({ where: { id: existante.id }, data: { ...donnees, classes: { create: classes } } })]);
    return { ok: true, grilleId: existante.id };
  }
  if ((await prisma.grilleOral.count({ where })) >= GRILLES_MAX) return echec("trop");
  const grille = await prisma.grilleOral.create({ data: { ...where, ...donnees, classes: { create: classes } }, select: { id: true } });
  return { ok: true, grilleId: grille.id };
}

/** Supprime une grille de l'enseignant, avec les oraux déjà évalués. */
export async function supprimerGrille(etablissementId: string, enseignantId: string, grilleId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { count } = await prisma.grilleOral.deleteMany({ where: { id: grilleId, etablissementId, enseignantId } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

/** Une grille de l'enseignant, et ses classes où il enseigne toujours la matière avec leurs élèves actifs. Null hors formule, ou si ce n'est pas la sienne. */
async function grilleEtEleves(etablissementId: string, enseignantId: string, grilleId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const grille = await prisma.grilleOral.findFirst({
    where: { id: grilleId, etablissementId, enseignantId },
    select: { id: true, titre: true, consigne: true, criteres: true, matiere: MATIERE, classes: { select: { classeId: true } } },
  });
  if (!grille) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, grille.matiere.id);
  const proposees = new Set(grille.classes.map((c) => c.classeId));
  const classes = enseignements.map((e) => e.classe).filter((c) => proposees.has(c.id));
  const eleves = await prisma.user.findMany({ where: { etablissementId, role: "ELEVE", statut: "ACTIF", classeId: { in: classes.map((c) => c.id) } }, orderBy: [{ nom: "asc" }, { prenom: "asc" }], select: { id: true, classeId: true, ...NOM } });
  const { classes: _classes, criteres, ...reste } = grille;
  return { grille: { ...reste, criteres: criteresEnregistres(criteres), classeIds: [...proposees], toutesLesClasses: enseignements.map((e) => e.classe) }, classes, eleves };
}

/** Une grille de l'enseignant et, classe par classe, où en est l'oral de chaque élève. Null hors formule, ou si ce n'est pas la sienne. */
export async function evaluationsDeLaGrille(etablissementId: string, enseignantId: string, grilleId: string) {
  const donnees = await grilleEtEleves(etablissementId, enseignantId, grilleId);
  if (!donnees) return null;
  const { grille, classes, eleves } = donnees;
  const [evaluations, total] = await Promise.all([
    prisma.evaluationOrale.findMany({ where: { grilleId: grille.id, etablissementId, eleveId: { in: eleves.map((e) => e.id) } }, select: { eleveId: true, note: true, publieeLe: true } }),
    prisma.evaluationOrale.count({ where: { grilleId: grille.id, etablissementId } }),
  ]);
  return {
    // Figée : au moins un élève est évalué, les critères ne changent plus.
    grille: { ...grille, figee: total > 0 },
    classes: classes.map((classe) => ({
      ...classe,
      eleves: eleves
        .filter((e) => e.classeId === classe.id)
        .map(({ classeId: _classeId, ...eleve }) => ({ eleve, evaluation: evaluations.find((e) => e.eleveId === eleve.id) ?? null })),
    })),
  };
}

/** L'oral d'un élève sur une grille de l'enseignant, à évaluer ou à corriger, et l'élève suivant de la classe. Null si l'élève n'est pas d'une classe de la grille. */
export async function evaluationDeLEleve(etablissementId: string, enseignantId: string, grilleId: string, eleveId: string) {
  const donnees = await grilleEtEleves(etablissementId, enseignantId, grilleId);
  const eleve = donnees?.eleves.find((e) => e.id === eleveId);
  if (!donnees || !eleve) return null;
  const { grille, classes, eleves } = donnees;
  const camarades = eleves.filter((e) => e.classeId === eleve.classeId);
  const suivant = camarades[camarades.findIndex((e) => e.id === eleve.id) + 1] ?? null;
  const evaluation = await prisma.evaluationOrale.findFirst({ where: { grilleId: grille.id, eleveId, etablissementId }, select: { niveaux: true, note: true, commentaire: true, publieeLe: true } });
  return {
    grille,
    eleve,
    classe: classes.find((c) => c.id === eleve.classeId) ?? null,
    suivantId: suivant?.id ?? null,
    niveaux: lireNiveaux(grille.criteres, (evaluation?.niveaux ?? {}) as Record<string, unknown>),
    note: evaluation?.note ?? null,
    commentaire: evaluation?.commentaire ?? "",
    publieeLe: evaluation?.publieeLe ?? null,
    existe: !!evaluation,
  };
}

/**
 * Enregistre l'oral d'un élève. En brouillon, la grille peut être incomplète
 * et rien n'est visible pour l'élève ; publiée, elle doit être complète et la
 * note est calculée ici. Un oral publié ne repasse pas en brouillon : l'élève
 * l'a vu (il se corrige, ou se retire).
 */
export async function enregistrerEvaluation(etablissementId: string, enseignantId: string, grilleId: string, eleveId: string, valeurs: Record<string, unknown>, commentaire: string, publier: boolean): Promise<{ ok: true; note: number | null } | Refus> {
  const donnees = await grilleEtEleves(etablissementId, enseignantId, grilleId);
  if (!donnees) return echec((await outilsAvancesOuverts(etablissementId)) ? "introuvable" : "formule");
  if (!donnees.eleves.some((e) => e.id === eleveId)) return echec("introuvable");
  const { grille } = donnees;
  const niveaux = lireNiveaux(grille.criteres, valeurs);
  const note = noteDeLaGrille(grille.criteres, niveaux);
  if (publier && note === null) return echec("incomplete");

  const cle = { grilleId_eleveId: { grilleId: grille.id, eleveId } };
  const existante = await prisma.evaluationOrale.findUnique({ where: cle, select: { publieeLe: true } });
  if (!publier && existante?.publieeLe) return echec("dejaPubliee");
  const ecrit = { niveaux, commentaire, note: publier ? note : null, publieeLe: publier ? (existante?.publieeLe ?? new Date()) : null };
  await prisma.evaluationOrale.upsert({ where: cle, create: { etablissementId, grilleId: grille.id, eleveId, ...ecrit }, update: ecrit });
  return { ok: true, note: ecrit.note };
}

/** Retire l'oral d'un élève (brouillon ou publié) d'une grille de l'enseignant. */
export async function retirerEvaluation(etablissementId: string, enseignantId: string, grilleId: string, eleveId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { count } = await prisma.evaluationOrale.deleteMany({ where: { grilleId, eleveId, etablissementId, grille: { etablissementId, enseignantId } } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

// ── Élève et parent ─────────────────────────────────────────────────

async function orauxPublies(etablissementId: string, eleveId: string) {
  const evaluations = await prisma.evaluationOrale.findMany({
    where: { eleveId, etablissementId, publieeLe: { not: null }, eleve: { etablissementId, role: "ELEVE" }, grille: { etablissementId } },
    orderBy: { publieeLe: "desc" },
    select: { id: true, niveaux: true, note: true, commentaire: true, publieeLe: true, grille: { select: { titre: true, consigne: true, criteres: true, matiere: MATIERE, enseignant: { select: NOM } } } },
  });
  return evaluations.map(({ niveaux, grille, ...e }) => {
    const criteres = criteresEnregistres(grille.criteres);
    return { ...e, grille: { ...grille, criteres }, niveaux: lireNiveaux(criteres, (niveaux ?? {}) as Record<string, unknown>) };
  });
}

/** Les oraux publiés de l'élève, les plus récents d'abord. Rien hors formule. */
export async function orauxDeLEleve(etablissementId: string, eleveId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  return orauxPublies(etablissementId, eleveId);
}

/** Les oraux publiés de chaque enfant du parent. Rien hors formule. */
export async function orauxDesEnfants(etablissementId: string, parentId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const liens = await prisma.lienParentEleve.findMany({
    where: { parentId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } },
    orderBy: { eleve: { prenom: "asc" } },
    select: { eleve: { select: { id: true, ...NOM, classe: { select: { nom: true } } } } },
  });
  return Promise.all(liens.map(async ({ eleve }) => ({ eleve, oraux: await orauxPublies(etablissementId, eleve.id) })));
}

export type OralPublie = Awaited<ReturnType<typeof orauxDeLEleve>>[number];
