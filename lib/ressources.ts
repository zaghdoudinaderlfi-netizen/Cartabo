import "server-only";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { choisirClasses, RESSOURCES_MAX, type ErreurRessource, type RessourceSaisie } from "./ressources-regles";

// Logiciels et liens par matière : l'enseignant les propose aux classes où il
// enseigne la matière ; les élèves de ces classes et leurs parents les voient.
//
// Règles vérifiées par tests/ressources-acces.test.ts :
//  - formule : rien n'est lu ni écrit hors de « gestion + outils avancés » ;
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant ne voit et ne modifie que SES ressources, pour
//    une matière et des classes de ses enseignements ; un élève ne lit que
//    celles de sa classe ; un parent, que celles des élèves qui lui sont liés.

type Resultat = { ok: true } | { ok: false; erreur: ErreurRessource };
const echec = (erreur: ErreurRessource): Resultat => ({ ok: false, erreur });

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;
const NOM = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;

/** Classes de l'année en cours où l'enseignant porte cette matière. */
function classesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  return prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: { matiere: MATIERE, classe: { select: { id: true, nom: true } } },
  });
}

/** Les ressources de l'enseignant pour une matière. Null hors formule, ou s'il n'enseigne pas cette matière. */
export async function listerRessourcesDeLEnseignant(etablissementId: string, enseignantId: string, matiereId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, matiereId);
  if (enseignements.length === 0) return null;
  const ressources = await prisma.ressource.findMany({
    where: { etablissementId, enseignantId, matiereId },
    orderBy: [{ createdAt: "desc" }],
    select: { id: true, titre: true, description: true, lien: true, classes: { select: { classeId: true } } },
  });
  return {
    matiere: enseignements[0].matiere,
    classes: enseignements.map((e) => e.classe),
    ressources: ressources.map((r) => ({ ...r, classeIds: r.classes.map((c) => c.classeId) })),
  };
}

/** Ajoute une ressource, ou modifie celle dont l'identifiant est donné. */
export async function enregistrerRessource(
  etablissementId: string,
  enseignantId: string,
  saisie: RessourceSaisie & { id: string | null; matiereId: string; classeIds: string[] }
): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, saisie.matiereId);
  if (enseignements.length === 0) return echec("introuvable");
  const choix = choisirClasses(saisie.classeIds, enseignements.map((e) => e.classe.id));
  if ("erreur" in choix) return echec(choix.erreur);

  const donnees = { titre: saisie.titre, description: saisie.description, lien: saisie.lien };
  const classes = choix.classeIds.map((classeId) => ({ classeId }));
  if (saisie.id) {
    // Sa propre ressource, dans cette matière : sinon, comme si elle n'existait pas.
    const existante = await prisma.ressource.findFirst({ where: { id: saisie.id, etablissementId, enseignantId, matiereId: saisie.matiereId }, select: { id: true } });
    if (!existante) return echec("introuvable");
    await prisma.$transaction([
      prisma.ressourceClasse.deleteMany({ where: { ressourceId: existante.id } }),
      prisma.ressource.update({ where: { id: existante.id }, data: { ...donnees, classes: { create: classes } } }),
    ]);
    return { ok: true };
  }
  const nombre = await prisma.ressource.count({ where: { etablissementId, enseignantId, matiereId: saisie.matiereId } });
  if (nombre >= RESSOURCES_MAX) return echec("trop");
  await prisma.ressource.create({ data: { etablissementId, enseignantId, matiereId: saisie.matiereId, ...donnees, classes: { create: classes } } });
  return { ok: true };
}

export async function supprimerRessource(etablissementId: string, enseignantId: string, ressourceId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { count } = await prisma.ressource.deleteMany({ where: { id: ressourceId, etablissementId, enseignantId } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

/** Ressources proposées à une classe, par un enseignant toujours actif qui y enseigne encore la matière. */
async function ressourcesDeLaClasse(etablissementId: string, classeId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const [ressources, enseignements] = await Promise.all([
    prisma.ressource.findMany({
      where: { etablissementId, classes: { some: { classeId, classe: { etablissementId } } }, enseignant: { etablissementId, statut: "ACTIF" } },
      orderBy: [{ matiere: { nom: "asc" } }, { createdAt: "desc" }],
      select: { id: true, titre: true, description: true, lien: true, enseignantId: true, matiere: MATIERE, enseignant: { select: NOM } },
    }),
    prisma.enseignement.findMany({ where: { classeId }, select: { enseignantId: true, matiereId: true } }),
  ]);
  const encoreEnseigne = new Set(enseignements.map((e) => `${e.enseignantId}|${e.matiereId}`));
  return ressources.filter((r) => encoreEnseigne.has(`${r.enseignantId}|${r.matiere.id}`)).map(({ enseignantId: _enseignantId, ...r }) => r);
}

/** Ressources de la classe de l'élève (vide s'il n'a pas de classe). */
export async function ressourcesDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  if (!eleve?.classeId) return [];
  return ressourcesDeLaClasse(etablissementId, eleve.classeId);
}

/** Ressources des classes des enfants liés à ce parent, enfant par enfant. */
export async function ressourcesDesEnfants(etablissementId: string, parentId: string) {
  const liens = await prisma.lienParentEleve.findMany({
    where: { parentId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } },
    orderBy: { eleve: { prenom: "asc" } },
    select: { eleve: { select: { id: true, ...NOM, classeId: true, classe: { select: { nom: true } } } } },
  });
  return Promise.all(liens.map(async ({ eleve }) => ({ eleve, ressources: eleve.classeId ? await ressourcesDeLaClasse(etablissementId, eleve.classeId) : [] })));
}
