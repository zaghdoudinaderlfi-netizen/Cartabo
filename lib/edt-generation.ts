import "server-only";
import { prisma } from "./prisma";
import { JOURS_EDT } from "./edt-regles";
import { CADRE_PAR_DEFAUT, diagnostiquer, genererEdt, heuresOuvertes, type CadreEdt, type Probleme } from "./edt-generateur";

// Générateur d'emploi du temps, côté base : ce que la direction règle (cadre de
// la semaine, heures de chaque cours, indisponibilités des enseignants), la
// proposition calculée par lib/edt-generateur.ts, et son application.
//
// Tout part de l'établissement du compte connecté et de l'année scolaire en
// cours. Une proposition n'est pas enregistrée : elle se recalcule à
// l'identique à partir de sa graine, pour être affichée puis appliquée.
// Vérifié par tests/edt-generation.test.ts.

const PERSONNE = { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
const anneeEnCours = (etablissementId: string) => ({ etablissementId, anneeScolaire: { courante: true } });

/** « completer » : tout ce qui est placé reste. « refaire » : les cours déjà générés sont remplacés, ceux placés à la main restent. */
export type ModeGeneration = "completer" | "refaire";

/** Le cadre de la semaine de l'établissement ; celui par défaut tant que la direction n'a rien réglé. */
export async function lireCadreEdt(etablissementId: string): Promise<CadreEdt> {
  const cadre = await prisma.cadreEdt.findUnique({ where: { etablissementId }, select: { jours: true, debut: true, fin: true, pauseDebut: true, pauseFin: true, apresMidisLibres: true, maxParJour: true } });
  return cadre ?? CADRE_PAR_DEFAUT;
}

export async function enregistrerCadreEdt(etablissementId: string, cadre: CadreEdt) {
  await prisma.cadreEdt.upsert({ where: { etablissementId }, create: { etablissementId, ...cadre }, update: cadre });
}

/** Les cours d'une classe, leurs heures par semaine, et ce qui est déjà placé dans l'emploi du temps. */
export async function volumesDeLaClasse(etablissementId: string, classeId: string) {
  const cours = await prisma.enseignement.findMany({
    where: { classeId, classe: anneeEnCours(etablissementId) },
    orderBy: { matiere: { nom: "asc" } },
    select: { id: true, heuresHebdo: true, seanceEdt: true, matiere: { select: { id: true, nom: true, nomAr: true } }, enseignant: { select: PERSONNE }, creneauxEdt: { select: { duree: true } } },
  });
  return cours.map(({ creneauxEdt, ...c }) => ({ ...c, heuresPlacees: creneauxEdt.reduce((somme, x) => somme + x.duree, 0) }));
}

/** Enregistre les heures des cours d'une classe. Un cours d'une autre classe ou d'un autre établissement est ignoré. Rend le nombre de cours modifiés. */
export async function enregistrerVolumes(etablissementId: string, classeId: string, volumes: { id: string; heures: number; seance: number }[]): Promise<number> {
  const siens = new Set((await prisma.enseignement.findMany({ where: { classeId, classe: anneeEnCours(etablissementId) }, select: { id: true } })).map((c) => c.id));
  const valides = volumes.filter((v) => siens.has(v.id));
  await prisma.$transaction(valides.map((v) => prisma.enseignement.update({ where: { id: v.id }, data: { heuresHebdo: v.heures, seanceEdt: v.seance } })));
  return valides.length;
}

/**
 * Recopie les heures de cette classe, matière par matière, dans les autres
 * classes du même niveau et de la même section. Rend le nombre de classes modifiées.
 */
export async function copierVolumesAuNiveau(etablissementId: string, classeId: string): Promise<number> {
  const classe = await prisma.classe.findFirst({ where: { id: classeId, ...anneeEnCours(etablissementId) }, select: { niveauId: true, sectionId: true, anneeScolaireId: true, enseignements: { select: { matiereId: true, heuresHebdo: true, seanceEdt: true } } } });
  if (!classe) return 0;
  const parMatiere = new Map(classe.enseignements.filter((c) => c.heuresHebdo > 0).map((c) => [c.matiereId, c]));
  const autres = await prisma.enseignement.findMany({
    where: { classe: { etablissementId, anneeScolaireId: classe.anneeScolaireId, niveauId: classe.niveauId, sectionId: classe.sectionId, id: { not: classeId } }, matiereId: { in: [...parMatiere.keys()] } },
    select: { id: true, classeId: true, matiereId: true },
  });
  await prisma.$transaction(autres.map((c) => prisma.enseignement.update({ where: { id: c.id }, data: { heuresHebdo: parMatiere.get(c.matiereId)!.heuresHebdo, seanceEdt: parMatiere.get(c.matiereId)!.seanceEdt } })));
  return new Set(autres.map((c) => c.classeId)).size;
}

/** Les enseignants qui ont des cours cette année : leurs heures par semaine et leurs heures d'indisponibilité. */
export async function enseignantsDuGenerateur(etablissementId: string) {
  const [cours, indisponibilites] = await Promise.all([
    prisma.enseignement.findMany({ where: { classe: anneeEnCours(etablissementId) }, select: { heuresHebdo: true, enseignant: { select: PERSONNE } } }),
    prisma.indisponibiliteEdt.groupBy({ by: ["enseignantId"], where: { etablissementId }, _count: true }),
  ]);
  const indisponibles = new Map(indisponibilites.map((i) => [i.enseignantId, i._count]));
  const parId = new Map<string, { enseignant: (typeof cours)[number]["enseignant"]; heures: number; indisponibles: number }>();
  for (const c of cours) {
    const ligne = parId.get(c.enseignant.id) ?? { enseignant: c.enseignant, heures: 0, indisponibles: indisponibles.get(c.enseignant.id) ?? 0 };
    ligne.heures += c.heuresHebdo;
    parId.set(c.enseignant.id, ligne);
  }
  return [...parId.values()].sort((a, b) => a.enseignant.nom.localeCompare(b.enseignant.nom, "fr"));
}

export function indisponibilitesDe(etablissementId: string, enseignantId: string) {
  return prisma.indisponibiliteEdt.findMany({ where: { etablissementId, enseignantId }, select: { jour: true, heure: true } });
}

/** Remplace les indisponibilités d'un enseignant de l'établissement. Faux si ce n'est pas un enseignant de l'établissement. */
export async function enregistrerIndisponibilites(etablissementId: string, enseignantId: string, cases: { jour: number; heure: number }[]): Promise<boolean> {
  const enseignant = await prisma.user.findFirst({ where: { id: enseignantId, etablissementId, role: "ENSEIGNANT" }, select: { id: true } });
  if (!enseignant) return false;
  await prisma.$transaction([
    prisma.indisponibiliteEdt.deleteMany({ where: { etablissementId, enseignantId } }),
    prisma.indisponibiliteEdt.createMany({ data: cases.map((c) => ({ etablissementId, enseignantId, jour: c.jour, heure: c.heure })), skipDuplicates: true }),
  ]);
  return true;
}

async function charger(etablissementId: string, mode: ModeGeneration) {
  const [cadre, cours, creneaux, indisponibilites] = await Promise.all([
    lireCadreEdt(etablissementId),
    prisma.enseignement.findMany({
      where: { classe: anneeEnCours(etablissementId) },
      orderBy: [{ classe: { nom: "asc" } }, { matiere: { nom: "asc" } }, { id: "asc" }],
      select: { id: true, heuresHebdo: true, seanceEdt: true, classe: { select: { id: true, nom: true } }, matiere: { select: { id: true, nom: true, nomAr: true } }, enseignant: { select: PERSONNE } },
    }),
    prisma.creneauEdt.findMany({ where: { etablissementId, enseignement: { classe: anneeEnCours(etablissementId) } }, select: { id: true, enseignementId: true, jour: true, heure: true, duree: true, salle: true, genere: true } }),
    prisma.indisponibiliteEdt.findMany({ where: { etablissementId }, select: { enseignantId: true, jour: true, heure: true } }),
  ]);
  const gardes = mode === "refaire" ? creneaux.filter((c) => !c.genere) : creneaux;
  const probleme: Probleme = {
    cadre,
    cours: cours.map((c) => ({ id: c.id, classeId: c.classe.id, enseignantId: c.enseignant.id, matiereId: c.matiere.id, heures: c.heuresHebdo, seance: c.seanceEdt })),
    fixes: gardes.map((c) => ({ enseignementId: c.enseignementId, jour: c.jour, heure: c.heure, duree: c.duree })),
    indisponibilites,
  };
  return { probleme, cours, gardes, generes: creneaux.filter((c) => c.genere).length };
}

/** La proposition du générateur pour cette graine, avec de quoi l'afficher. Rien n'est écrit. */
export async function proposerEdt(etablissementId: string, { graine, mode }: { graine: number; mode: ModeGeneration }) {
  const { probleme, cours, gardes, generes } = await charger(etablissementId, mode);
  return {
    cadre: probleme.cadre,
    cours,
    /** Les cours qui restent en place : la proposition se pose autour. */
    gardes,
    /** Nombre de cours déjà placés par le générateur, tous modes confondus. */
    generes,
    sansHeures: cours.filter((c) => c.heuresHebdo === 0).length,
    heuresOuvertes: JOURS_EDT.reduce((somme, j) => somme + heuresOuvertes(probleme.cadre, j).length, 0),
    alertes: diagnostiquer(probleme),
    proposition: genererEdt(probleme, graine),
  };
}

/**
 * Applique la proposition de cette graine : elle est recalculée sur l'état
 * actuel de la base (un cours placé entre-temps est donc respecté), puis ses
 * cours sont écrits, marqués « générés ». En mode « refaire », les cours
 * générés précédents sont retirés d'abord.
 */
export async function appliquerEdt(etablissementId: string, { graine, mode }: { graine: number; mode: ModeGeneration }): Promise<{ places: number; nonPlaces: number }> {
  const { probleme } = await charger(etablissementId, mode);
  const proposition = genererEdt(probleme, graine);
  await prisma.$transaction([
    ...(mode === "refaire" ? [prisma.creneauEdt.deleteMany({ where: { etablissementId, genere: true, enseignement: { classe: anneeEnCours(etablissementId) } } })] : []),
    prisma.creneauEdt.createMany({ data: proposition.places.map((p) => ({ etablissementId, enseignementId: p.enseignementId, jour: p.jour, heure: p.heure, duree: p.duree, genere: true })) }),
  ]);
  return { places: proposition.places.length, nonPlaces: proposition.nonPlaces.length };
}

/** Retire les cours placés par le générateur ; ceux placés à la main restent. Rend le nombre de cours retirés. */
export async function effacerCoursGeneres(etablissementId: string): Promise<number> {
  return (await prisma.creneauEdt.deleteMany({ where: { etablissementId, genere: true } })).count;
}
