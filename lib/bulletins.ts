import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { classer, mentionPour, moyenneDeLaMatiere, moyenneGenerale, type ErreurBulletins } from "./bulletins-regles";

// Bulletins : réglages de l'établissement (types de devoirs, mentions, rang),
// clôture des trimestres et calcul des bulletins.
//
// Mêmes règles que lib/notes.ts, vérifiées par tests/bulletins-acces.test.ts :
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : la direction règle et lit tout son établissement ; un élève ne
//    lit que son bulletin, un parent que celui d'un élève qui lui est lié, et
//    seulement pour un trimestre clôturé.
// Les règles de calcul sont dans lib/bulletins-regles.ts.

export type Resultat = { ok: true } | { ok: false; erreur: ErreurBulletins };

const OK: Resultat = { ok: true };
const echec = (erreur: ErreurBulletins): Resultat => ({ ok: false, erreur });

function estDoublon(e: unknown): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}

const NOMS = { nom: true, nomAr: true } as const;
const NOM_ELEVE = { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true } as const;

// ───────────────────────────────────────────────
//  Réglages (direction)
// ───────────────────────────────────────────────

export async function lireReglages(etablissementId: string) {
  const [etablissement, types, mentions] = await Promise.all([
    prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { bulletinAvecRang: true } }),
    prisma.typeEvaluation.findMany({
      where: { etablissementId },
      orderBy: { createdAt: "asc" },
      select: { id: true, ...NOMS, poids: true, _count: { select: { evaluations: true } } },
    }),
    prisma.mention.findMany({ where: { etablissementId }, orderBy: { seuil: "desc" }, select: { id: true, seuil: true, ...NOMS } }),
  ]);
  return { avecRang: etablissement?.bulletinAvecRang ?? false, types, mentions };
}

/** Types de devoirs proposés à l'enseignant quand il crée une évaluation. */
export function listerTypes(etablissementId: string) {
  return prisma.typeEvaluation.findMany({
    where: { etablissementId },
    orderBy: { createdAt: "asc" },
    select: { id: true, ...NOMS, poids: true },
  });
}

export async function definirRang(etablissementId: string, avecRang: boolean): Promise<Resultat> {
  await prisma.etablissement.update({ where: { id: etablissementId }, data: { bulletinAvecRang: avecRang } });
  return OK;
}

type TypeSaisi = { nom: string; nomAr: string | null; poids: number };

export async function creerType(etablissementId: string, type: TypeSaisi): Promise<Resultat> {
  try {
    await prisma.typeEvaluation.create({ data: { etablissementId, ...type } });
  } catch (e) {
    if (estDoublon(e)) return echec("typeExistant");
    throw e;
  }
  return OK;
}

export async function modifierType(etablissementId: string, typeId: string, type: TypeSaisi): Promise<Resultat> {
  try {
    const { count } = await prisma.typeEvaluation.updateMany({ where: { id: typeId, etablissementId }, data: type });
    return count ? OK : echec("introuvable");
  } catch (e) {
    if (estDoublon(e)) return echec("typeExistant");
    throw e;
  }
}

/** Les évaluations de ce type restent, sans type (poids 1). */
export async function supprimerType(etablissementId: string, typeId: string): Promise<Resultat> {
  const { count } = await prisma.typeEvaluation.deleteMany({ where: { id: typeId, etablissementId } });
  return count ? OK : echec("introuvable");
}

export async function creerMention(
  etablissementId: string,
  mention: { seuil: number; nom: string; nomAr: string | null }
): Promise<Resultat> {
  try {
    await prisma.mention.create({ data: { etablissementId, ...mention } });
  } catch (e) {
    if (estDoublon(e)) return echec("mentionExistante");
    throw e;
  }
  return OK;
}

export async function supprimerMention(etablissementId: string, mentionId: string): Promise<Resultat> {
  const { count } = await prisma.mention.deleteMany({ where: { id: mentionId, etablissementId } });
  return count ? OK : echec("introuvable");
}

// ───────────────────────────────────────────────
//  Trimestres : clôture
// ───────────────────────────────────────────────

/** Trimestres de l'année en cours. */
export function listerPeriodes(etablissementId: string) {
  return prisma.periode.findMany({
    where: { anneeScolaire: { etablissementId, courante: true } },
    orderBy: { ordre: "asc" },
    select: { id: true, ...NOMS, ordre: true, dateDebut: true, dateFin: true, cloturee: true },
  });
}

/** Clôturer fige les notes du trimestre et ouvre le bulletin aux élèves et aux parents ; rouvrir fait l'inverse. */
export async function definirCloture(etablissementId: string, periodeId: string, cloturee: boolean): Promise<Resultat> {
  const { count } = await prisma.periode.updateMany({
    where: { id: periodeId, anneeScolaire: { etablissementId } },
    data: { cloturee },
  });
  return count ? OK : echec("introuvable");
}

// ───────────────────────────────────────────────
//  Calcul
// ───────────────────────────────────────────────

/**
 * Bulletins de tous les élèves d'une classe pour un trimestre. Null si la
 * classe ou le trimestre n'appartient pas à l'établissement, ou si le
 * trimestre n'est pas de l'année de la classe.
 */
export async function calculerBulletinsDeLaClasse(etablissementId: string, classeId: string, periodeId: string) {
  const classe = await prisma.classe.findFirst({
    where: { id: classeId, etablissementId },
    select: {
      id: true,
      nom: true,
      niveauId: true,
      sectionId: true,
      niveau: { select: NOMS },
      anneeScolaire: { select: { id: true, libelle: true } },
      etablissement: { select: { ...NOMS, ville: true, bulletinAvecRang: true } },
    },
  });
  if (!classe) return null;
  const periode = await prisma.periode.findFirst({
    where: { id: periodeId, anneeScolaireId: classe.anneeScolaire.id },
    select: { id: true, ...NOMS, ordre: true, dateDebut: true, dateFin: true, cloturee: true },
  });
  if (!periode) return null;

  const [eleves, evaluations, programme, mentions, absences] = await Promise.all([
    prisma.user.findMany({
      where: { classeId: classe.id, etablissementId, role: "ELEVE" },
      orderBy: [{ nom: "asc" }, { prenom: "asc" }],
      select: NOM_ELEVE,
    }),
    prisma.evaluation.findMany({
      where: { etablissementId, classeId: classe.id, periodeId: periode.id },
      select: {
        bareme: true,
        matiere: { select: { id: true, ...NOMS } },
        type: { select: { poids: true } },
        notes: { where: { valeur: { not: null } }, select: { eleveId: true, valeur: true } },
      },
    }),
    prisma.programme.findMany({
      where: { etablissementId, niveauId: classe.niveauId, sectionId: classe.sectionId },
      select: { matiereId: true, coefficient: true },
    }),
    prisma.mention.findMany({ where: { etablissementId }, select: { seuil: true, ...NOMS } }),
    prisma.absence.groupBy({
      by: ["eleveId", "type"],
      where: { etablissementId, appel: { classeId: classe.id, date: { gte: periode.dateDebut, lte: periode.dateFin } } },
      _count: true,
    }),
  ]);

  const coefficient = new Map(programme.map((p) => [p.matiereId, p.coefficient]));
  const matieres = [...new Map(evaluations.map((e) => [e.matiere.id, e.matiere])).values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));

  const calcules = eleves.map((eleve) => {
    const lignes = matieres.map((matiere) => {
      const notes = evaluations
        .filter((e) => e.matiere.id === matiere.id)
        .flatMap((e) => e.notes.filter((n) => n.eleveId === eleve.id).map((n) => ({ valeur: n.valeur!, bareme: e.bareme, poids: e.type?.poids ?? 1 })));
      return {
        matiere,
        // Matière absente du programme du niveau : coefficient 1.
        coefficient: coefficient.get(matiere.id) ?? 1,
        moyenne: moyenneDeLaMatiere(notes),
        nbNotes: notes.length,
      };
    });
    const moyenne = moyenneGenerale(lignes);
    const compte = (type: "ABSENCE" | "RETARD") => absences.find((a) => a.eleveId === eleve.id && a.type === type)?._count ?? 0;
    return { eleve, lignes, moyenne, mention: mentionPour(moyenne, mentions), absences: compte("ABSENCE"), retards: compte("RETARD") };
  });

  const rangs = classer(calcules.map((c) => ({ eleveId: c.eleve.id, moyenne: c.moyenne })));
  const avecRang = classe.etablissement.bulletinAvecRang;
  return {
    classe,
    periode,
    avecRang,
    effectif: eleves.length,
    // Sans le réglage, le rang n'est pas transmis aux écrans.
    bulletins: calcules.map((c) => ({ ...c, rang: avecRang ? (rangs.get(c.eleve.id) ?? null) : null })),
  };
}

export type BulletinsDeLaClasse = NonNullable<Awaited<ReturnType<typeof calculerBulletinsDeLaClasse>>>;
export type Bulletin = Omit<BulletinsDeLaClasse, "bulletins"> & { bulletin: BulletinsDeLaClasse["bulletins"][number] };

/** Bulletin d'un élève de l'établissement (direction). Null hors établissement. */
export async function lireBulletin(etablissementId: string, eleveId: string, periodeId: string): Promise<Bulletin | null> {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  if (!eleve?.classeId) return null;
  const calcul = await calculerBulletinsDeLaClasse(etablissementId, eleve.classeId, periodeId);
  const bulletin = calcul?.bulletins.find((b) => b.eleve.id === eleveId);
  if (!calcul || !bulletin) return null;
  const { bulletins: _autres, ...commun } = calcul;
  return { ...commun, bulletin };
}

/** Trimestres clôturés de l'année de la classe de l'élève : ceux dont le bulletin est publié. */
export async function listerBulletinsPublies(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({
    where: { id: eleveId, etablissementId, role: "ELEVE" },
    select: { classe: { select: { anneeScolaireId: true } } },
  });
  if (!eleve?.classe) return [];
  return prisma.periode.findMany({
    where: { anneeScolaireId: eleve.classe.anneeScolaireId, cloturee: true },
    orderBy: { ordre: "desc" },
    select: { id: true, ...NOMS },
  });
}

/** Bulletin de l'élève lui-même : seulement pour un trimestre clôturé. */
export async function lireBulletinDeLEleve(etablissementId: string, eleveId: string, periodeId: string) {
  const bulletin = await lireBulletin(etablissementId, eleveId, periodeId);
  return bulletin?.periode.cloturee ? bulletin : null;
}

async function estParentDe(etablissementId: string, parentId: string, eleveId: string) {
  const lien = await prisma.lienParentEleve.findFirst({
    where: { parentId, eleveId, parent: { etablissementId }, eleve: { etablissementId } },
    select: { id: true },
  });
  return !!lien;
}

/** Trimestres publiés d'un enfant ; liste vide si cet élève n'est pas lié à ce parent. */
export async function listerBulletinsPubliesDeLEnfant(etablissementId: string, parentId: string, eleveId: string) {
  return (await estParentDe(etablissementId, parentId, eleveId)) ? listerBulletinsPublies(etablissementId, eleveId) : [];
}

/** Bulletin d'un enfant ; null si cet élève n'est pas lié à ce parent ou si le trimestre n'est pas clôturé. */
export async function lireBulletinDeLEnfant(etablissementId: string, parentId: string, eleveId: string, periodeId: string) {
  return (await estParentDe(etablissementId, parentId, eleveId)) ? lireBulletinDeLEleve(etablissementId, eleveId, periodeId) : null;
}
