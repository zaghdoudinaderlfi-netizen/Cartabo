import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { coursEnCours } from "./direct-regles";
import { lireTraits, pagesEnregistrees, type Trait } from "./fiches-interactives-regles";

// Tableau du cours en direct : l'enseignant montre à la classe un de ses
// documents interactifs et y trace au crayon ; les élèves du cours ouvrent ce
// document et voient ses traits se mettre à jour.
//
// Règles vérifiées par tests/direct-tableau-acces.test.ts : un enseignant ne
// montre qu'un de SES documents publiés, de la matière du cours et proposé à
// la classe du cours, et ne trace que sur SES cours en cours ; un élève ne lit
// que le tableau d'un cours de sa classe.

type Resultat = { ok: true } | { ok: false; erreur: "formule" | "introuvable" | "termine" };
const echec = (erreur: "formule" | "introuvable" | "termine") => ({ ok: false as const, erreur });
const nbPages = (fiche: { source: string; pages: unknown }) => (fiche.source === "HTML" ? 1 : pagesEnregistrees(fiche.pages).length);

/** Un cours de l'enseignant, avec ce qu'il faut pour choisir le document à montrer. */
function sonCours(etablissementId: string, enseignantId: string, coursId: string) {
  return prisma.coursEnDirect.findFirst({
    where: { id: coursId, etablissementId, enseignement: { enseignantId } },
    select: { id: true, ouvertLe: true, fermeLe: true, ficheId: true, tableau: true, enseignement: { select: { matiereId: true, classeId: true, classe: { select: { nom: true } } } } },
  });
}

/** Les documents que l'enseignant peut montrer dans ce cours : les siens, publiés, de la matière, proposés à la classe. */
const montrables = (etablissementId: string, enseignantId: string, cours: { enseignement: { matiereId: string; classeId: string } }) => ({
  etablissementId,
  enseignantId,
  publie: true,
  matiereId: cours.enseignement.matiereId,
  classes: { some: { classeId: cours.enseignement.classeId } },
});

/** Le tableau d'un cours de l'enseignant : le document montré, ses traits, et les documents qu'il peut montrer. Null hors formule, ou si ce n'est pas son cours. */
export async function tableauDeLEnseignant(etablissementId: string, enseignantId: string, coursId: string, maintenant = new Date()) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const cours = await sonCours(etablissementId, enseignantId, coursId);
  if (!cours) return null;
  const disponibles = await prisma.fiche.findMany({ where: montrables(etablissementId, enseignantId, cours), orderBy: { createdAt: "desc" }, select: { id: true, titre: true, source: true, pages: true } });
  const montre = disponibles.find((f) => f.id === cours.ficheId) ?? null;
  return {
    coursId: cours.id,
    enCours: coursEnCours(cours, maintenant),
    classe: cours.enseignement.classe.nom,
    matiereId: cours.enseignement.matiereId,
    ficheId: montre?.id ?? null,
    traits: montre ? lireTraits(cours.tableau, nbPages(montre)) : [],
    disponibles: disponibles.map((f) => ({ id: f.id, titre: f.titre })),
  };
}

/** L'enseignant montre un de ses documents à la classe du cours (ou plus aucun : `ficheId` nul). Le tableau repart vide. */
export async function montrerFiche(etablissementId: string, enseignantId: string, coursId: string, ficheId: string | null, maintenant = new Date()): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await sonCours(etablissementId, enseignantId, coursId);
  if (!cours) return echec("introuvable");
  if (!coursEnCours(cours, maintenant)) return echec("termine");
  if (ficheId && !(await prisma.fiche.findFirst({ where: { id: ficheId, ...montrables(etablissementId, enseignantId, cours) }, select: { id: true } }))) return echec("introuvable");
  await prisma.coursEnDirect.update({ where: { id: cours.id }, data: { ficheId, tableau: [], tableauMajLe: maintenant } });
  return { ok: true };
}

/** L'enseignant enregistre ce qu'il a tracé sur le document montré. */
export async function tracerAuTableau(etablissementId: string, enseignantId: string, coursId: string, brut: unknown, maintenant = new Date()): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await sonCours(etablissementId, enseignantId, coursId);
  if (!cours || !cours.ficheId) return echec("introuvable");
  if (!coursEnCours(cours, maintenant)) return echec("termine");
  const fiche = await prisma.fiche.findFirst({ where: { id: cours.ficheId, ...montrables(etablissementId, enseignantId, cours) }, select: { source: true, pages: true } });
  if (!fiche) return echec("introuvable");
  await prisma.coursEnDirect.update({ where: { id: cours.id }, data: { tableau: lireTraits(brut, nbPages(fiche)) as unknown as Prisma.InputJsonValue, tableauMajLe: maintenant } });
  return { ok: true };
}

/**
 * Ce qu'un élève voit du tableau d'un cours en direct de sa classe : le
 * document montré (son identifiant et son titre) et les traits de
 * l'enseignant. Null si ce cours n'est pas pour lui.
 */
export async function tableauPourLEleve(etablissementId: string, eleveId: string, coursId: string, maintenant = new Date()): Promise<{ enCours: boolean; ficheId: string | null; titre: string | null; traits: Trait[] } | null> {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE", statut: "ACTIF" }, select: { classeId: true } });
  if (!eleve?.classeId) return null;
  const cours = await prisma.coursEnDirect.findFirst({
    where: { id: coursId, etablissementId, enseignement: { classeId: eleve.classeId, lienVisio: { not: null }, enseignant: { etablissementId, statut: "ACTIF" } } },
    select: { ouvertLe: true, fermeLe: true, tableau: true, fiche: { select: { id: true, titre: true, publie: true, source: true, pages: true, classes: { where: { classeId: eleve.classeId }, select: { classeId: true } } } } },
  });
  if (!cours) return null;
  const enCours = coursEnCours(cours, maintenant);
  // Un document repassé en brouillon, ou retiré à la classe, n'est plus montré.
  const fiche = enCours && cours.fiche?.publie && cours.fiche.classes.length > 0 ? cours.fiche : null;
  return { enCours, ficheId: fiche?.id ?? null, titre: fiche?.titre ?? null, traits: fiche ? lireTraits(cours.tableau, nbPages(fiche)) : [] };
}
