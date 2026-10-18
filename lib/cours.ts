import "server-only";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { choisirClasses } from "./ressources-regles";
import { CHAPITRES_MAX, LECONS_MAX, voisinAEchanger, type ErreurCours, type LeconSaisie } from "./cours-regles";
import { retirerDuStockage } from "./cours-stockage";

// Cours par matière et par chapitre : l'enseignant range des leçons dans des
// chapitres, pour les classes où il enseigne la matière ; les élèves de ces
// classes et leurs parents lisent les leçons publiées.
//
// Règles vérifiées par tests/cours-acces.test.ts :
//  - formule : rien n'est lu ni écrit hors de « gestion + outils avancés » ;
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant ne voit et ne modifie que SES chapitres et ses
//    leçons, pour une matière et des classes de ses enseignements ; un élève ne
//    lit que les leçons PUBLIÉES des chapitres proposés à sa classe ; un
//    parent, que celles des élèves qui lui sont liés.

type Resultat = { ok: true } | { ok: false; erreur: ErreurCours };
const echec = (erreur: ErreurCours): { ok: false; erreur: ErreurCours } => ({ ok: false, erreur });

const MATIERE = { select: { id: true, code: true, nom: true, nomAr: true } } as const;
const NOM = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
const ORDRE = [{ ordre: "asc" as const }, { createdAt: "asc" as const }];
const FICHIERS = { orderBy: { createdAt: "asc" as const }, select: { id: true, nom: true, type: true, taille: true } };

/** Classes de l'année en cours où l'enseignant porte cette matière. */
function classesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  return prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: { matiere: MATIERE, classe: { select: { id: true, nom: true } } },
  });
}

/** Rang suivant dans une liste ordonnée. */
const rangSuivant = (dernier: { ordre: number } | null) => (dernier ? dernier.ordre + 1 : 0);

// ── Enseignant ──────────────────────────────────────────────────────

/** Les chapitres et les leçons de l'enseignant pour une matière. Null hors formule, ou s'il n'enseigne pas cette matière. */
export async function coursDeLEnseignant(etablissementId: string, enseignantId: string, matiereId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, matiereId);
  if (enseignements.length === 0) return null;
  const chapitres = await prisma.chapitre.findMany({
    where: { etablissementId, enseignantId, matiereId },
    orderBy: ORDRE,
    select: {
      id: true,
      titre: true,
      classes: { select: { classeId: true } },
      lecons: { orderBy: ORDRE, select: { id: true, titre: true, publiee: true } },
    },
  });
  return {
    matiere: enseignements[0].matiere,
    classes: enseignements.map((e) => e.classe),
    chapitres: chapitres.map(({ classes, ...c }) => ({ ...c, classeIds: classes.map((x) => x.classeId) })),
  };
}

/** Nombre de chapitres et de leçons de l'enseignant, matière par matière (toutes ses matières de l'année). Vide hors formule. */
export async function matieresAvecCours(etablissementId: string, enseignantId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const [enseignements, chapitres] = await Promise.all([
    prisma.enseignement.findMany({
      where: { enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } },
      orderBy: { matiere: { nom: "asc" } },
      select: { matiere: MATIERE },
    }),
    prisma.chapitre.findMany({ where: { etablissementId, enseignantId }, select: { matiereId: true, _count: { select: { lecons: true } } } }),
  ]);
  const matieres = [...new Map(enseignements.map((e) => [e.matiere.id, e.matiere])).values()];
  return matieres.map((matiere) => {
    const siens = chapitres.filter((c) => c.matiereId === matiere.id);
    return { matiere, chapitres: siens.length, lecons: siens.reduce((n, c) => n + c._count.lecons, 0) };
  });
}

/** Ajoute un chapitre, ou modifie celui dont l'identifiant est donné. */
export async function enregistrerChapitre(
  etablissementId: string,
  enseignantId: string,
  saisie: { id: string | null; matiereId: string; titre: string; classeIds: string[] }
): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, saisie.matiereId);
  if (enseignements.length === 0) return echec("introuvable");
  const choix = choisirClasses(saisie.classeIds, enseignements.map((e) => e.classe.id));
  if ("erreur" in choix) return echec("classeInconnue");
  const classes = choix.classeIds.map((classeId) => ({ classeId }));

  if (saisie.id) {
    // Son propre chapitre, dans cette matière : sinon, comme s'il n'existait pas.
    const existant = await prisma.chapitre.findFirst({ where: { id: saisie.id, etablissementId, enseignantId, matiereId: saisie.matiereId }, select: { id: true } });
    if (!existant) return echec("introuvable");
    await prisma.$transaction([
      prisma.chapitreClasse.deleteMany({ where: { chapitreId: existant.id } }),
      prisma.chapitre.update({ where: { id: existant.id }, data: { titre: saisie.titre, classes: { create: classes } } }),
    ]);
    return { ok: true };
  }
  const where = { etablissementId, enseignantId, matiereId: saisie.matiereId };
  if ((await prisma.chapitre.count({ where })) >= CHAPITRES_MAX) return echec("trop");
  const dernier = await prisma.chapitre.findFirst({ where, orderBy: { ordre: "desc" }, select: { ordre: true } });
  await prisma.chapitre.create({ data: { ...where, titre: saisie.titre, ordre: rangSuivant(dernier), classes: { create: classes } } });
  return { ok: true };
}

/** Supprime un chapitre de l'enseignant, avec ses leçons. */
export async function supprimerChapitre(etablissementId: string, enseignantId: string, chapitreId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fichiers = await prisma.fichierLecon.findMany({ where: { etablissementId, lecon: { chapitre: { id: chapitreId, etablissementId, enseignantId } } }, select: { chemin: true } });
  const { count } = await prisma.chapitre.deleteMany({ where: { id: chapitreId, etablissementId, enseignantId } });
  if (count !== 1) return echec("introuvable");
  await retirerDuStockage(fichiers.map((f) => f.chemin));
  return { ok: true };
}

/** Monte ou descend d'un cran un chapitre de l'enseignant, parmi ceux de la matière. */
export async function deplacerChapitre(etablissementId: string, enseignantId: string, chapitreId: string, sens: "monter" | "descendre"): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const chapitre = await prisma.chapitre.findFirst({ where: { id: chapitreId, etablissementId, enseignantId }, select: { matiereId: true } });
  if (!chapitre) return echec("introuvable");
  const liste = await prisma.chapitre.findMany({ where: { etablissementId, enseignantId, matiereId: chapitre.matiereId }, orderBy: ORDRE, select: { id: true } });
  // Toute la liste est renumérotée : deux chapitres ne gardent jamais le même rang.
  return renumeroter(liste, chapitreId, sens, (id, ordre) => prisma.chapitre.update({ where: { id }, data: { ordre } }));
}

async function renumeroter(liste: { id: string }[], id: string, sens: "monter" | "descendre", ecrire: (id: string, ordre: number) => ReturnType<typeof prisma.chapitre.update> | ReturnType<typeof prisma.lecon.update>): Promise<Resultat> {
  const echange = voisinAEchanger(liste, id, sens);
  if (!echange) return { ok: true }; // déjà au bout
  const [a, b] = echange;
  const ordre = liste.map((e) => (e.id === a.id ? b.id : e.id === b.id ? a.id : e.id));
  await prisma.$transaction(ordre.map((elementId, rang) => ecrire(elementId, rang)));
  return { ok: true };
}

/** Un chapitre de l'enseignant, pour y écrire une leçon. */
function chapitreDeLEnseignant(etablissementId: string, enseignantId: string, chapitreId: string) {
  return prisma.chapitre.findFirst({ where: { id: chapitreId, etablissementId, enseignantId }, select: { id: true, titre: true, matiere: MATIERE } });
}

/** Le chapitre où l'enseignant ajoute une leçon. Null hors formule, ou si ce n'est pas le sien. */
export async function chapitrePourUneLecon(etablissementId: string, enseignantId: string, chapitreId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  return chapitreDeLEnseignant(etablissementId, enseignantId, chapitreId);
}

/** Une leçon de l'enseignant, pour la modifier. Null hors formule, ou si ce n'est pas la sienne. */
export async function leconDeLEnseignant(etablissementId: string, enseignantId: string, leconId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  return prisma.lecon.findFirst({
    where: { id: leconId, etablissementId, chapitre: { etablissementId, enseignantId } },
    select: { id: true, titre: true, contenu: true, lien: true, lienIntegre: true, video: true, publiee: true, fichiers: FICHIERS, chapitre: { select: { id: true, titre: true, matiere: MATIERE } } },
  });
}

/** Ajoute une leçon à un chapitre de l'enseignant, ou modifie celle dont l'identifiant est donné. */
export async function enregistrerLecon(
  etablissementId: string,
  enseignantId: string,
  saisie: LeconSaisie & { id: string | null; chapitreId: string }
): Promise<{ ok: true; leconId: string } | { ok: false; erreur: ErreurCours }> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const donnees = { titre: saisie.titre, contenu: saisie.contenu, lien: saisie.lien, lienIntegre: !!saisie.lien && !!saisie.lienIntegre, video: saisie.video, publiee: saisie.publiee };
  if (saisie.id) {
    const { count } = await prisma.lecon.updateMany({ where: { id: saisie.id, etablissementId, chapitre: { etablissementId, enseignantId } }, data: donnees });
    return count === 1 ? { ok: true, leconId: saisie.id } : echec("introuvable");
  }
  const chapitre = await chapitreDeLEnseignant(etablissementId, enseignantId, saisie.chapitreId);
  if (!chapitre) return echec("introuvable");
  if ((await prisma.lecon.count({ where: { chapitreId: chapitre.id } })) >= LECONS_MAX) return echec("trop");
  const derniere = await prisma.lecon.findFirst({ where: { chapitreId: chapitre.id }, orderBy: { ordre: "desc" }, select: { ordre: true } });
  const lecon = await prisma.lecon.create({ data: { etablissementId, chapitreId: chapitre.id, ...donnees, ordre: rangSuivant(derniere) }, select: { id: true } });
  return { ok: true, leconId: lecon.id };
}

/** Publie une leçon de l'enseignant, ou la repasse en brouillon. */
export async function publierLecon(etablissementId: string, enseignantId: string, leconId: string, publiee: boolean): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { count } = await prisma.lecon.updateMany({ where: { id: leconId, etablissementId, chapitre: { etablissementId, enseignantId } }, data: { publiee } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

export async function supprimerLecon(etablissementId: string, enseignantId: string, leconId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fichiers = await prisma.fichierLecon.findMany({ where: { etablissementId, lecon: { id: leconId, chapitre: { etablissementId, enseignantId } } }, select: { chemin: true } });
  const { count } = await prisma.lecon.deleteMany({ where: { id: leconId, etablissementId, chapitre: { etablissementId, enseignantId } } });
  if (count !== 1) return echec("introuvable");
  await retirerDuStockage(fichiers.map((f) => f.chemin));
  return { ok: true };
}

/** Monte ou descend d'un cran une leçon de l'enseignant, dans son chapitre. */
export async function deplacerLecon(etablissementId: string, enseignantId: string, leconId: string, sens: "monter" | "descendre"): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const lecon = await prisma.lecon.findFirst({ where: { id: leconId, etablissementId, chapitre: { etablissementId, enseignantId } }, select: { chapitreId: true } });
  if (!lecon) return echec("introuvable");
  const liste = await prisma.lecon.findMany({ where: { chapitreId: lecon.chapitreId }, orderBy: ORDRE, select: { id: true } });
  return renumeroter(liste, leconId, sens, (id, ordre) => prisma.lecon.update({ where: { id }, data: { ordre } }));
}

// ── Élève et parent ─────────────────────────────────────────────────

/**
 * Ce qu'un chapitre doit vérifier pour être montré à une classe : il lui est
 * proposé, par un enseignant toujours actif. Que l'enseignant y enseigne encore
 * la matière est vérifié ensuite (encoreEnseignes).
 */
const pourLaClasse = (etablissementId: string, classeId: string) => ({
  etablissementId,
  classes: { some: { classeId, classe: { etablissementId } } },
  enseignant: { etablissementId, statut: "ACTIF" as const },
});

async function encoreEnseignes(classeId: string) {
  const enseignements = await prisma.enseignement.findMany({ where: { classeId }, select: { enseignantId: true, matiereId: true } });
  return new Set(enseignements.map((e) => `${e.enseignantId}|${e.matiereId}`));
}

/** Chapitres proposés à une classe et leurs leçons publiées (les titres seulement), rangés par matière. Un chapitre sans leçon publiée n'y figure pas. */
async function coursDeLaClasse(etablissementId: string, classeId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const [chapitres, enseignes] = await Promise.all([
    prisma.chapitre.findMany({
      where: { ...pourLaClasse(etablissementId, classeId), lecons: { some: { publiee: true } } },
      orderBy: [{ matiere: { nom: "asc" } }, ...ORDRE],
      select: {
        id: true,
        titre: true,
        enseignantId: true,
        matiere: MATIERE,
        enseignant: { select: NOM },
        lecons: { where: { publiee: true }, orderBy: ORDRE, select: { id: true, titre: true } },
      },
    }),
    encoreEnseignes(classeId),
  ]);
  return chapitres.filter((c) => enseignes.has(`${c.enseignantId}|${c.matiere.id}`)).map(({ enseignantId: _enseignantId, ...c }) => c);
}

/** Une leçon publiée d'un chapitre proposé à l'une de ces classes. Null sinon. */
async function leconDesClasses(etablissementId: string, classeIds: string[], leconId: string) {
  if (classeIds.length === 0 || !(await outilsAvancesOuverts(etablissementId))) return null;
  const lecon = await prisma.lecon.findFirst({
    where: { id: leconId, etablissementId, publiee: true },
    select: {
      id: true,
      titre: true,
      contenu: true,
      lien: true,
      lienIntegre: true,
      video: true,
      updatedAt: true,
      fichiers: FICHIERS,
      chapitre: { select: { id: true, titre: true, enseignantId: true, matiere: MATIERE, enseignant: { select: { ...NOM, statut: true, etablissementId: true } }, classes: { select: { classeId: true } } } },
    },
  });
  if (!lecon || lecon.chapitre.enseignant.statut !== "ACTIF" || lecon.chapitre.enseignant.etablissementId !== etablissementId) return null;
  const { chapitre } = lecon;
  for (const classeId of classeIds) {
    if (!chapitre.classes.some((c) => c.classeId === classeId)) continue;
    if ((await encoreEnseignes(classeId)).has(`${chapitre.enseignantId}|${chapitre.matiere.id}`)) {
      // Les leçons publiées du même chapitre, pour passer à la précédente ou à la suivante.
      const voisines = await prisma.lecon.findMany({ where: { chapitreId: chapitre.id, publiee: true }, orderBy: ORDRE, select: { id: true, titre: true } });
      const { statut: _statut, etablissementId: _etablissement, ...enseignant } = chapitre.enseignant;
      return { id: lecon.id, titre: lecon.titre, contenu: lecon.contenu, lien: lecon.lien, lienIntegre: lecon.lienIntegre, video: lecon.video, updatedAt: lecon.updatedAt, fichiers: lecon.fichiers, chapitre: { titre: chapitre.titre, matiere: chapitre.matiere, enseignant }, voisines };
    }
  }
  return null;
}

async function classeDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  return eleve?.classeId ?? null;
}

/** Cours de la classe de l'élève (vide s'il n'a pas de classe). */
export async function coursDeLEleve(etablissementId: string, eleveId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return [];
  return coursDeLaClasse(etablissementId, classeId);
}

/** Une leçon publiée pour la classe de l'élève. Null sinon. */
/**
 * Note qu'un élève a ouvert une leçon (suivi de la classe). À n'appeler
 * qu'après leconPourLEleve, qui a vérifié qu'il peut la lire. Un échec
 * n'empêche pas l'élève de lire sa leçon.
 */
export async function noterLecture(etablissementId: string, eleveId: string, leconId: string) {
  try {
    await prisma.lectureLecon.upsert({
      where: { leconId_eleveId: { leconId, eleveId } },
      create: { etablissementId, leconId, eleveId },
      update: { derniereLe: new Date(), nombre: { increment: 1 } },
    });
  } catch (e) {
    console.error("Lecture de leçon non notée :", e instanceof Error ? e.message : e);
  }
}

export async function leconPourLEleve(etablissementId: string, eleveId: string, leconId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return null;
  return leconDesClasses(etablissementId, [classeId], leconId);
}

function enfantsDuParent(etablissementId: string, parentId: string) {
  return prisma.lienParentEleve.findMany({
    where: { parentId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } },
    orderBy: { eleve: { prenom: "asc" } },
    select: { eleve: { select: { id: true, ...NOM, classeId: true, classe: { select: { nom: true } } } } },
  });
}

/** Cours des classes des enfants liés à ce parent, enfant par enfant. */
export async function coursDesEnfants(etablissementId: string, parentId: string) {
  const liens = await enfantsDuParent(etablissementId, parentId);
  return Promise.all(liens.map(async ({ eleve }) => ({ eleve, chapitres: eleve.classeId ? await coursDeLaClasse(etablissementId, eleve.classeId) : [] })));
}

/** Une leçon publiée pour la classe d'un des enfants liés à ce parent. Null sinon. */
export async function leconPourLeParent(etablissementId: string, parentId: string, leconId: string) {
  const liens = await enfantsDuParent(etablissementId, parentId);
  const classeIds = [...new Set(liens.map((l) => l.eleve.classeId).filter((id): id is string => !!id))];
  return leconDesClasses(etablissementId, classeIds, leconId);
}
