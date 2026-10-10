import "server-only";
import { prisma } from "./prisma";
import { comparerAmenagements, type TypeAmenagement } from "./amenagements-regles";

// Aménagements des élèves et calculatrice par matière.
//
// Un enseignant ne règle que les aménagements des élèves de SES classes ; la
// direction règle la calculatrice des matières de SON établissement. Vérifié
// par tests/amenagements-acces.test.ts.

export type Resultat = { ok: true } | { ok: false; erreur: "introuvable" };
const PERSONNE = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;

/** Les élèves des classes de l'enseignant (année en cours) et leurs aménagements, classe par classe. */
export function elevesEtAmenagements(etablissementId: string, enseignantId: string) {
  return prisma.classe.findMany({
    where: { etablissementId, anneeScolaire: { courante: true }, enseignements: { some: { enseignantId } } },
    orderBy: [{ niveau: { ordre: "asc" } }, { nom: "asc" }],
    select: {
      id: true,
      nom: true,
      eleves: {
        where: { role: "ELEVE", statut: "ACTIF" },
        orderBy: [{ nom: "asc" }, { prenom: "asc" }],
        select: { id: true, ...PERSONNE, amenagements: { orderBy: { createdAt: "asc" }, select: { type: true, validePar: { select: PERSONNE } } } },
      },
    },
  });
}

/**
 * Fixe les aménagements d'un élève d'une classe de l'enseignant : ceux qui
 * sont cochés sont validés par lui, ceux qui ne le sont plus sont retirés.
 * Un aménagement déjà validé par un collègue garde son nom.
 */
export async function reglerAmenagements(etablissementId: string, enseignantId: string, eleveId: string, types: TypeAmenagement[]): Promise<Resultat> {
  const eleve = await prisma.user.findFirst({
    where: { id: eleveId, etablissementId, role: "ELEVE", classe: { enseignements: { some: { enseignantId } } } },
    select: { id: true, amenagements: { select: { type: true } } },
  });
  if (!eleve) return { ok: false, erreur: "introuvable" };

  const { aAjouter, aRetirer } = comparerAmenagements(eleve.amenagements.map((a) => a.type), types);
  await prisma.$transaction([
    prisma.amenagementEleve.deleteMany({ where: { eleveId, type: { in: aRetirer } } }),
    prisma.amenagementEleve.createMany({ data: aAjouter.map((type) => ({ etablissementId, eleveId, type, valideParId: enseignantId })), skipDuplicates: true }),
  ]);
  return { ok: true };
}

/** Les types d'aménagement d'un élève (pour savoir, par exemple, s'il a la calculatrice partout). */
export async function amenagementsDeLEleve(etablissementId: string, eleveId: string): Promise<string[]> {
  return (await prisma.amenagementEleve.findMany({ where: { etablissementId, eleveId }, select: { type: true } })).map((a) => a.type);
}

/** Vrai si la calculatrice est proposée dans les contenus de cette matière de l'établissement. */
export async function calculatriceDeLaMatiere(etablissementId: string, matiereId: string): Promise<boolean> {
  return !!(await prisma.matiere.findFirst({ where: { id: matiereId, etablissementId, calculatrice: true }, select: { id: true } }));
}

/** La direction autorise ou retire la calculatrice pour une matière. */
export async function reglerCalculatrice(etablissementId: string, matiereId: string, autorisee: boolean): Promise<Resultat> {
  const { count } = await prisma.matiere.updateMany({ where: { id: matiereId, etablissementId }, data: { calculatrice: autorisee } });
  return count ? { ok: true } : { ok: false, erreur: "introuvable" };
}
