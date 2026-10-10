import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { choisirClasses } from "./ressources-regles";
import { adresseDEnvoi, adressesDeLecture, retirerDuStockage, tailleDansLeStockage } from "./cours-stockage";
import { TAILLE_MAX_FICHIER, TYPES_DE_FICHIER, avecNomDeTelechargement, type FichierSaisi } from "./cours-regles";
import { extensionDe } from "./fichiers";
import type { RoleCartabo } from "./roles";
import { CASIERS_MAX, FICHIERS_MAX_DEPOT, cheminDuDepot, dossierDuDepot, enRetard, type CasierSaisi, type ErreurCasier } from "./casier-regles";

// Casier : l'enseignant ouvre un casier pour un travail à rendre ; les élèves
// des classes concernées y déposent leurs fichiers tant qu'il est ouvert ;
// l'enseignant les télécharge et laisse un mot à chacun.
//
// Règles vérifiées par tests/casier-acces.test.ts :
//  - formule : rien n'est lu ni écrit hors de « gestion + outils avancés » ;
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant ne voit que SES casiers et les dépôts de ses
//    classes ; un élève ne voit que les casiers ouverts à sa classe et ne
//    touche qu'à SON dépôt, tant que le casier est ouvert ; un fichier déposé
//    ne se télécharge que par son élève, par l'enseignant du casier et par un
//    parent de cet élève.

type Refus = { ok: false; erreur: ErreurCasier };
type Resultat = { ok: true } | Refus;
const echec = (erreur: ErreurCasier): Refus => ({ ok: false, erreur });

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;
const NOM = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
const FICHIERS = { orderBy: { createdAt: "asc" as const }, select: { id: true, nom: true, type: true, taille: true } };
const VALIDITE_TELECHARGEMENT_S = 60;

function classesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  return prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: { matiere: MATIERE, classe: { select: { id: true, nom: true } } },
  });
}

// ── Enseignant ──────────────────────────────────────────────────────

/** Les casiers de l'enseignant pour une matière, les plus récents d'abord. Null hors formule, ou s'il n'enseigne pas cette matière. */
export async function casiersDeLEnseignant(etablissementId: string, enseignantId: string, matiereId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, matiereId);
  if (enseignements.length === 0) return null;
  const casiers = await prisma.casier.findMany({
    where: { etablissementId, enseignantId, matiereId },
    orderBy: { createdAt: "desc" },
    select: { id: true, titre: true, consigne: true, pourLe: true, ouvert: true, classes: { select: { classeId: true } }, depots: { where: { fichiers: { some: {} } }, select: { id: true } } },
  });
  return {
    matiere: enseignements[0].matiere,
    classes: enseignements.map((e) => e.classe),
    casiers: casiers.map(({ classes, depots, ...c }) => ({ ...c, classeIds: classes.map((x) => x.classeId), depots: depots.length })),
  };
}

/** Ouvre un casier, ou modifie celui dont l'identifiant est donné. */
export async function enregistrerCasier(etablissementId: string, enseignantId: string, saisie: CasierSaisi & { id: string | null; matiereId: string; classeIds: string[] }): Promise<{ ok: true; casierId: string } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, saisie.matiereId);
  if (enseignements.length === 0) return echec("introuvable");
  const choix = choisirClasses(saisie.classeIds, enseignements.map((e) => e.classe.id));
  if ("erreur" in choix) return echec("classeInconnue");
  const classes = choix.classeIds.map((classeId) => ({ classeId }));
  const donnees = { titre: saisie.titre, consigne: saisie.consigne, pourLe: saisie.pourLe };
  const where = { etablissementId, enseignantId, matiereId: saisie.matiereId };

  if (saisie.id) {
    const existant = await prisma.casier.findFirst({ where: { id: saisie.id, ...where }, select: { id: true } });
    if (!existant) return echec("introuvable");
    await prisma.$transaction([prisma.casierClasse.deleteMany({ where: { casierId: existant.id } }), prisma.casier.update({ where: { id: existant.id }, data: { ...donnees, classes: { create: classes } } })]);
    return { ok: true, casierId: existant.id };
  }
  if ((await prisma.casier.count({ where })) >= CASIERS_MAX) return echec("trop");
  const casier = await prisma.casier.create({ data: { ...where, ...donnees, classes: { create: classes } }, select: { id: true } });
  return { ok: true, casierId: casier.id };
}

/** Ouvre ou ferme un casier de l'enseignant : fermé, il n'accepte plus ni dépôt ni retrait. */
export async function ouvrirCasier(etablissementId: string, enseignantId: string, casierId: string, ouvert: boolean): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { count } = await prisma.casier.updateMany({ where: { id: casierId, etablissementId, enseignantId }, data: { ouvert } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

/** Supprime un casier de l'enseignant, avec les dépôts des élèves et leurs fichiers. */
export async function supprimerCasier(etablissementId: string, enseignantId: string, casierId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fichiers = await prisma.fichierDepot.findMany({ where: { etablissementId, depot: { casier: { id: casierId, etablissementId, enseignantId } } }, select: { chemin: true } });
  const { count } = await prisma.casier.deleteMany({ where: { id: casierId, etablissementId, enseignantId } });
  if (count !== 1) return echec("introuvable");
  await retirerDuStockage(fichiers.map((f) => f.chemin));
  return { ok: true };
}

/** Un casier de l'enseignant et, classe par classe, le dépôt de chaque élève. Null hors formule, ou si ce n'est pas le sien. */
export async function depotsDuCasier(etablissementId: string, enseignantId: string, casierId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const casier = await prisma.casier.findFirst({
    where: { id: casierId, etablissementId, enseignantId },
    select: { id: true, titre: true, consigne: true, pourLe: true, ouvert: true, matiere: MATIERE, classes: { select: { classeId: true } } },
  });
  if (!casier) return null;
  // Les classes du casier où il enseigne toujours la matière.
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, casier.matiere.id);
  const proposees = new Set(casier.classes.map((c) => c.classeId));
  const classes = enseignements.map((e) => e.classe).filter((c) => proposees.has(c.id));
  const eleves = await prisma.user.findMany({ where: { etablissementId, role: "ELEVE", statut: "ACTIF", classeId: { in: classes.map((c) => c.id) } }, orderBy: [{ nom: "asc" }, { prenom: "asc" }], select: { id: true, classeId: true, ...NOM } });
  const depots = await prisma.depotCasier.findMany({ where: { casierId: casier.id, etablissementId, eleveId: { in: eleves.map((e) => e.id) } }, select: { id: true, eleveId: true, message: true, commentaire: true, deposeLe: true, fichiers: FICHIERS } });
  const { classes: _classes, ...reste } = casier;
  return {
    casier: { ...reste, classeIds: [...proposees], toutesLesClasses: enseignements.map((e) => e.classe) },
    classes: classes.map((classe) => ({
      ...classe,
      eleves: eleves
        .filter((e) => e.classeId === classe.id)
        .map(({ classeId: _classeId, ...eleve }) => {
          const depot = depots.find((d) => d.eleveId === eleve.id && d.fichiers.length > 0) ?? null;
          return { eleve, depot: depot && { ...depot, enRetard: enRetard(depot.deposeLe, casier.pourLe) } };
        }),
    })),
  };
}

/** L'enseignant laisse un mot sur le dépôt d'un élève, dans un de ses casiers. */
export async function commenterDepot(etablissementId: string, enseignantId: string, depotId: string, commentaire: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { count } = await prisma.depotCasier.updateMany({ where: { id: depotId, etablissementId, casier: { etablissementId, enseignantId } }, data: { commentaire } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

// ── Élève ───────────────────────────────────────────────────────────

/** Ce qu'un casier doit vérifier pour être montré à une classe (que l'enseignant y enseigne encore la matière est vérifié ensuite). */
const pourLaClasse = (etablissementId: string, classeId: string) => ({
  etablissementId,
  classes: { some: { classeId, classe: { etablissementId } } },
  enseignant: { etablissementId, statut: "ACTIF" as const },
});

async function encoreEnseignes(classeId: string) {
  const enseignements = await prisma.enseignement.findMany({ where: { classeId }, select: { enseignantId: true, matiereId: true } });
  return new Set(enseignements.map((e) => `${e.enseignantId}|${e.matiereId}`));
}

async function classeDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE", statut: "ACTIF" }, select: { classeId: true } });
  return eleve?.classeId ?? null;
}

/** Casiers ouverts à la classe de l'élève (les plus récents d'abord), avec l'état de son dépôt. */
export async function casiersDeLEleve(etablissementId: string, eleveId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId || !(await outilsAvancesOuverts(etablissementId))) return [];
  const [casiers, enseignes] = await Promise.all([
    prisma.casier.findMany({
      where: pourLaClasse(etablissementId, classeId),
      orderBy: { createdAt: "desc" },
      select: { id: true, titre: true, pourLe: true, ouvert: true, enseignantId: true, matiere: MATIERE, enseignant: { select: NOM }, depots: { where: { eleveId, etablissementId }, select: { commentaire: true, _count: { select: { fichiers: true } } } } },
    }),
    encoreEnseignes(classeId),
  ]);
  return casiers
    .filter((c) => enseignes.has(`${c.enseignantId}|${c.matiere.id}`))
    .map(({ enseignantId: _enseignantId, depots, ...c }) => ({ ...c, fichiers: depots[0]?._count.fichiers ?? 0, commente: !!depots[0]?.commentaire }));
}

/** Un casier ouvert à la classe de l'élève. Null sinon. */
async function casierDeSaClasse(etablissementId: string, eleveId: string, casierId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return null;
  const casier = await prisma.casier.findFirst({
    where: { id: casierId, ...pourLaClasse(etablissementId, classeId) },
    select: { id: true, titre: true, consigne: true, pourLe: true, ouvert: true, enseignantId: true, matiere: MATIERE, enseignant: { select: NOM } },
  });
  if (!casier || !(await encoreEnseignes(classeId)).has(`${casier.enseignantId}|${casier.matiere.id}`)) return null;
  const { enseignantId: _enseignantId, ...reste } = casier;
  return reste;
}

/** Un casier où l'élève dépose : la consigne, son propre dépôt, le mot de l'enseignant. Null s'il n'est pas ouvert à sa classe. */
export async function casierPourLEleve(etablissementId: string, eleveId: string, casierId: string) {
  const casier = await casierDeSaClasse(etablissementId, eleveId, casierId);
  if (!casier) return null;
  const depot = await prisma.depotCasier.findFirst({ where: { casierId: casier.id, eleveId, etablissementId }, select: { message: true, commentaire: true, deposeLe: true, fichiers: FICHIERS } });
  return { ...casier, message: depot?.message ?? "", commentaire: depot?.commentaire ?? "", deposeLe: depot?.deposeLe ?? null, enRetard: enRetard(depot?.deposeLe ?? null, casier.pourLe), fichiers: depot?.fichiers ?? [] };
}

/** Le casier où l'élève peut encore écrire (ouvert à sa classe, et pas fermé), et son dépôt s'il existe. */
async function sonDepot(etablissementId: string, eleveId: string, casierId: string) {
  const casier = await casierDeSaClasse(etablissementId, eleveId, casierId);
  if (!casier) return "introuvable" as const;
  if (!casier.ouvert) return "ferme" as const;
  const depot = await prisma.depotCasier.findFirst({ where: { casierId: casier.id, eleveId, etablissementId }, select: { id: true, _count: { select: { fichiers: true } } } });
  return { casierId: casier.id, depot };
}

/** Adresse d'envoi signée pour un fichier que l'élève dépose dans un casier ouvert à sa classe. */
export async function preparerDepot(etablissementId: string, eleveId: string, casierId: string, fichier: FichierSaisi): Promise<{ ok: true; adresse: string; chemin: string; type: string } | Refus> {
  const etat = await sonDepot(etablissementId, eleveId, casierId);
  if (typeof etat === "string") return echec(etat);
  if ((etat.depot?._count.fichiers ?? 0) >= FICHIERS_MAX_DEPOT) return echec("fichierTrop");
  try {
    const chemin = `${dossierDuDepot(etablissementId, etat.casierId, eleveId)}${randomUUID()}.${fichier.extension}`;
    return { ok: true, adresse: await adresseDEnvoi(chemin), chemin, type: fichier.type };
  } catch (e) {
    console.error("[casier] envoi de fichier :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/** Enregistre un fichier que l'élève vient de déposer : le chemin doit être dans SON dossier du casier, la taille est relue dans le stockage. */
export async function enregistrerFichierDepot(etablissementId: string, eleveId: string, casierId: string, chemin: unknown, nom: string, maintenant = new Date()): Promise<Resultat> {
  const etat = await sonDepot(etablissementId, eleveId, casierId);
  if (typeof etat === "string") return echec(etat);
  if ((etat.depot?._count.fichiers ?? 0) >= FICHIERS_MAX_DEPOT) return echec("fichierTrop");
  if (!cheminDuDepot(chemin, etablissementId, etat.casierId, eleveId)) return echec("formulaire");
  if (await prisma.fichierDepot.findUnique({ where: { chemin }, select: { id: true } })) return echec("formulaire");
  try {
    const taille = await tailleDansLeStockage(chemin);
    if (taille === null) return echec("introuvable");
    if (taille <= 0 || taille > TAILLE_MAX_FICHIER) {
      await retirerDuStockage([chemin]);
      return echec("fichierTaille");
    }
    const fichier = { etablissementId, nom, chemin, type: TYPES_DE_FICHIER[extensionDe(chemin)], taille };
    await prisma.depotCasier.upsert({
      where: { casierId_eleveId: { casierId: etat.casierId, eleveId } },
      create: { etablissementId, casierId: etat.casierId, eleveId, deposeLe: maintenant, fichiers: { create: fichier } },
      update: { deposeLe: maintenant, fichiers: { create: fichier } },
    });
    return { ok: true };
  } catch (e) {
    console.error("[casier] enregistrement de fichier :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/** L'élève retire un de ses fichiers, tant que le casier est ouvert. */
export async function supprimerFichierDepot(etablissementId: string, eleveId: string, fichierId: string): Promise<Resultat> {
  const fichier = await prisma.fichierDepot.findFirst({ where: { id: fichierId, etablissementId, depot: { eleveId, etablissementId } }, select: { id: true, chemin: true, depot: { select: { casierId: true } } } });
  if (!fichier) return echec((await outilsAvancesOuverts(etablissementId)) ? "introuvable" : "formule");
  const etat = await sonDepot(etablissementId, eleveId, fichier.depot.casierId);
  if (typeof etat === "string") return echec(etat);
  await prisma.fichierDepot.delete({ where: { id: fichier.id } });
  await retirerDuStockage([fichier.chemin]);
  return { ok: true };
}

/** L'élève écrit un message pour accompagner son dépôt, tant que le casier est ouvert. */
export async function enregistrerMessage(etablissementId: string, eleveId: string, casierId: string, message: string): Promise<Resultat> {
  const etat = await sonDepot(etablissementId, eleveId, casierId);
  if (typeof etat === "string") return echec(etat);
  await prisma.depotCasier.upsert({ where: { casierId_eleveId: { casierId: etat.casierId, eleveId } }, create: { etablissementId, casierId: etat.casierId, eleveId, message }, update: { message } });
  return { ok: true };
}

// ── Téléchargement ──────────────────────────────────────────────────

/** Adresse de téléchargement signée d'un fichier déposé, pour son élève, l'enseignant du casier ou un parent de l'élève. Null sinon. */
export async function adresseDuFichierDepose(etablissementId: string, compte: { id: string; role: RoleCartabo }, fichierId: string): Promise<string | null | "stockage"> {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const fichier = await prisma.fichierDepot.findFirst({
    where: { id: fichierId, etablissementId, depot: { etablissementId, casier: { etablissementId } } },
    select: { chemin: true, nom: true, depot: { select: { eleveId: true, casier: { select: { enseignantId: true } } } } },
  });
  if (!fichier) return null;
  const { eleveId, casier } = fichier.depot;
  const autorise =
    (compte.role === "ELEVE" && compte.id === eleveId) ||
    (compte.role === "ENSEIGNANT" && compte.id === casier.enseignantId) ||
    (compte.role === "PARENT" && !!(await prisma.lienParentEleve.findFirst({ where: { parentId: compte.id, eleveId, parent: { etablissementId }, eleve: { etablissementId } }, select: { id: true } })));
  if (!autorise) return null;
  const [adresse] = await adressesDeLecture([fichier.chemin], VALIDITE_TELECHARGEMENT_S);
  return adresse ? avecNomDeTelechargement(adresse, fichier.nom) : "stockage";
}
