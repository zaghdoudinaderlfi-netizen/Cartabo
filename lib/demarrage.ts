import "server-only";
import { prisma } from "./prisma";
import { etapesDemarrage, progression, type Compteurs } from "./demarrage-regles";

// Mise en route d'un établissement par sa direction. Même règle d'isolement
// que lib/structure.ts : tout est compté dans l'établissement de l'appelant.

export async function etatDemarrage(etablissementId: string) {
  const [etablissement, annee, niveaux, matieres, enseignants, enseignements, eleves, parentsLies] = await Promise.all([
    prisma.etablissement.findUnique({
      where: { id: etablissementId },
      select: { nomAr: true, logoUrl: true, estDemo: true, demarrageMasque: true, identifiantsDistribuesLe: true },
    }),
    prisma.anneeScolaire.findFirst({
      where: { etablissementId, courante: true },
      select: { _count: { select: { periodes: true, classes: true } } },
    }),
    prisma.niveau.count({ where: { etablissementId } }),
    prisma.matiere.count({ where: { etablissementId } }),
    prisma.user.count({ where: { etablissementId, role: "ENSEIGNANT" } }),
    prisma.enseignement.count({ where: { classe: { etablissementId } } }),
    prisma.user.count({ where: { etablissementId, role: "ELEVE", classeId: { not: null } } }),
    prisma.lienParentEleve.count({ where: { parent: { etablissementId }, eleve: { etablissementId } } }),
  ]);

  const compteurs: Compteurs = {
    nomAr: !!etablissement?.nomAr,
    logo: !!etablissement?.logoUrl,
    anneeCourante: !!annee,
    periodes: annee?._count.periodes ?? 0,
    niveaux,
    classes: annee?._count.classes ?? 0,
    matieres,
    enseignants,
    enseignements,
    eleves,
    parentsLies,
    identifiantsDistribues: !!etablissement?.identifiantsDistribuesLe,
  };
  const etapes = etapesDemarrage(compteurs);
  return {
    etapes,
    compteurs,
    ...progression(etapes),
    masque: etablissement?.demarrageMasque ?? false,
    // L'établissement de démonstration est déjà en route : pas de liste.
    estDemo: etablissement?.estDemo ?? false,
  };
}

/** Masque (ou remontre) la liste sur le tableau de bord ; la page « Mise en route » reste accessible. */
export async function masquerDemarrage(etablissementId: string, masque: boolean) {
  await prisma.etablissement.update({ where: { id: etablissementId }, data: { demarrageMasque: masque } });
}

/** Note la première remise d'identifiants : la dernière étape est faite. */
export async function noterIdentifiantsDistribues(etablissementId: string) {
  await prisma.etablissement.updateMany({
    where: { id: etablissementId, identifiantsDistribuesLe: null },
    data: { identifiantsDistribuesLe: new Date() },
  });
}
