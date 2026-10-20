import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { outilsAvancesOuverts } from "../tableau-de-bord";
import { validerContenu, outilsProposes, problemeDePublication, type ProblemePublication } from "./blocs/registre";
import { contenuDuModele, type Modele } from "./modeles";
import { COURS_MAX_PAR_ENSEIGNANT, titreDeCopie, type Enregistrement, type ErreurStudio } from "./regles";
import { lireContenu, type ContenuCours } from "./types";

// Studio de création de cours, côté enseignant.
//  - formule : réservé à la formule « gestion + outils avancés » ;
//  - isolement : tout est lu dans l'établissement de l'appelant ;
//  - périmètre : un cours ne s'ouvre, ne s'enregistre, ne se publie que par
//    son enseignant ; un cours se crée pour une matière qu'il enseigne.
// Hors périmètre : « introuvable ». Vérifié par tests/studio-acces.test.ts.

type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; erreur: ErreurStudio };
const reussi = <T>(valeur: T): Resultat<T> => ({ ok: true, valeur });
const echec = (erreur: ErreurStudio): { ok: false; erreur: ErreurStudio } => ({ ok: false, erreur });

const MATIERE = { select: { id: true, nom: true, nomAr: true, code: true } } as const;
const PERSONNE = { select: { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true } } as const;

/** Cours que l'enseignant peut modifier : les siens, et ceux où un collègue l'a invité (co-édition). */
const modifiable = (enseignantId: string) => ({ OR: [{ enseignantId }, { coEditeurs: { some: { enseignantId } } }] });
/** Cours que l'enseignant peut lire et copier : en plus, ceux que leurs auteurs partagent avec l'établissement. */
const lisible = (enseignantId: string) => ({ OR: [{ enseignantId }, { coEditeurs: { some: { enseignantId } } }, { partage: "ETABLISSEMENT" as const }] });
const NIVEAU = { select: { id: true, nom: true, nomAr: true } } as const;

/** Matières et niveaux que l'enseignant enseigne cette année (choix d'un nouveau cours, filtres). */
export async function matieresEtNiveaux(etablissementId: string, enseignantId: string) {
  const enseignements = await prisma.enseignement.findMany({
    where: { enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    select: { matiere: MATIERE, classe: { select: { niveau: { select: { ...NIVEAU.select, ordre: true } } } } },
  });
  const matieres = [...new Map(enseignements.map((e) => [e.matiere.id, e.matiere])).values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const niveaux = [...new Map(enseignements.map((e) => [e.classe.niveau.id, e.classe.niveau])).values()].sort((a, b) => a.ordre - b.ordre);
  return { matieres, niveaux };
}

export type VueBibliotheque = "miens" | "partages" | "collegues";
export type FiltreBibliotheque = { recherche?: string; matiereId?: string; niveauId?: string; archives?: boolean; vue?: VueBibliotheque };

/** Bibliothèque de l'enseignant : ses cours, les plus récents d'abord. Null hors formule. */
export async function bibliotheque(etablissementId: string, enseignantId: string, { recherche, matiereId, niveauId, archives = false, vue = "miens" }: FiltreBibliotheque = {}) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const portee = vue === "partages" ? { coEditeurs: { some: { enseignantId } } } : vue === "collegues" ? { partage: "ETABLISSEMENT" as const, enseignantId: { not: enseignantId } } : { enseignantId };
  return prisma.cours.findMany({
    where: {
      etablissementId,
      ...portee,
      statut: vue === "miens" && archives ? "ARCHIVE" : { not: "ARCHIVE" },
      ...(matiereId ? { matiereId } : {}),
      ...(niveauId ? { niveauId } : {}),
      ...(recherche ? { OR: [{ titre: { contains: recherche, mode: "insensitive" as const } }, { titreAr: { contains: recherche, mode: "insensitive" as const } }] } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: { id: true, titre: true, titreAr: true, langue: true, statut: true, updatedAt: true, estModele: true, partage: true, matiere: MATIERE, niveau: NIVEAU, enseignant: PERSONNE, _count: { select: { versions: true, coEditeurs: true } } },
  });
}

/** Le cours, pour le studio : seulement par son enseignant. Null sinon (ou hors formule). */
export async function coursPourStudio(etablissementId: string, enseignantId: string, coursId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const cours = await prisma.cours.findFirst({
    where: { id: coursId, etablissementId, ...modifiable(enseignantId) },
    select: {
      id: true, titre: true, titreAr: true, langue: true, statut: true, contenu: true, updatedAt: true, estModele: true, partage: true, enseignantId: true,
      matiere: MATIERE, niveau: NIVEAU, enseignant: PERSONNE,
      etablissement: { select: { outilsStudio: true } },
      coEditeurs: { select: { enseignant: PERSONNE } },
      _count: { select: { versions: true } },
    },
  });
  if (!cours) return null;
  return { ...cours, proprietaire: cours.enseignantId === enseignantId, contenu: lireContenu(cours.contenu), outils: outilsProposes(cours.etablissement.outilsStudio, cours.matiere.code).map((m) => m.type) };
}

/** Crée un cours vide, ou depuis un modèle, pour une matière que l'enseignant enseigne. */
export async function creerCours(
  etablissementId: string,
  enseignantId: string,
  { matiereId, niveauId, titre, langue, modele }: { matiereId: string; niveauId: string | null; titre: string; langue: "FR" | "AR"; modele: Modele | null },
  traduireModele: (langue: "fr" | "ar") => Promise<(cle: string) => string>
): Promise<Resultat<{ id: string }>> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const { matieres, niveaux } = await matieresEtNiveaux(etablissementId, enseignantId);
  if (!matieres.some((m) => m.id === matiereId)) return echec("introuvable");
  if (niveauId && !niveaux.some((n) => n.id === niveauId)) return echec("introuvable");
  if ((await prisma.cours.count({ where: { etablissementId, enseignantId } })) >= COURS_MAX_PAR_ENSEIGNANT) return echec("trop");
  const contenu: ContenuCours = modele ? contenuDuModele(modele, await traduireModele(langue === "AR" ? "ar" : "fr")) : [];
  const cours = await prisma.cours.create({
    data: { etablissementId, enseignantId, matiereId, niveauId, titre, langue, contenu: contenu as Prisma.InputJsonValue },
    select: { id: true },
  });
  return reussi(cours);
}

/**
 * « Importer mes documents » : ajoute à la fin du cours les blocs faits à
 * partir des fichiers déposés (validés un à un par le registre). Seulement
 * sur un cours de l'enseignant ; l'ordre et les blocs existants sont gardés.
 */
export async function ajouterBlocs(etablissementId: string, enseignantId: string, coursId: string, blocs: ContenuCours): Promise<Resultat<{ total: number }>> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, enseignantId, statut: { not: "ARCHIVE" } }, select: { contenu: true } });
  if (!cours) return echec("introuvable");
  const existants = lireContenu(cours.contenu);
  const ids = new Set(existants.map((b) => b.id));
  if (blocs.some((b) => ids.has(b.id))) return echec("contenu");
  const validation = validerContenu([...existants, ...blocs]);
  if (!validation.ok) return echec("contenu");
  await prisma.cours.update({ where: { id: coursId }, data: { contenu: validation.contenu as Prisma.InputJsonValue } });
  return reussi({ total: validation.contenu.length });
}

/**
 * Enregistrement automatique du studio : titre, langue, contenu (validé bloc
 * par bloc). Refusé si le cours a été enregistré ailleurs depuis l'ouverture
 * (`base`), pour ne pas écraser un autre onglet.
 */
export async function enregistrerCours(etablissementId: string, enseignantId: string, e: Enregistrement): Promise<Resultat<{ enregistreLe: string }>> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const validation = validerContenu(e.contenu);
  if (!validation.ok) return echec("contenu");
  const { count } = await prisma.cours.updateMany({
    where: { id: e.coursId, etablissementId, ...modifiable(enseignantId), statut: { not: "ARCHIVE" }, updatedAt: { lte: new Date(e.base) } },
    data: { titre: e.titre, titreAr: e.titreAr || null, langue: e.langue, contenu: validation.contenu as Prisma.InputJsonValue },
  });
  if (count === 0) {
    const actuel = await prisma.cours.findFirst({ where: { id: e.coursId, etablissementId, ...modifiable(enseignantId), statut: { not: "ARCHIVE" } }, select: { titre: true, titreAr: true, langue: true, contenu: true, updatedAt: true } });
    if (!actuel) return echec("introuvable");
    // Un enregistrement réussi dont la réponse s'est perdue (réseau lent) puis renvoyé tel quel : ce n'est pas un conflit.
    const identique = actuel.titre === e.titre && (actuel.titreAr ?? null) === (e.titreAr || null) && actuel.langue === e.langue && JSON.stringify(lireContenu(actuel.contenu)) === JSON.stringify(validation.contenu);
    return identique ? reussi({ enregistreLe: actuel.updatedAt.toISOString() }) : echec("conflit");
  }
  const apres = await prisma.cours.findUniqueOrThrow({ where: { id: e.coursId }, select: { updatedAt: true } });
  return reussi({ enregistreLe: apres.updatedAt.toISOString() });
}

/** Publie le cours : une version figée de plus (numéro suivant). Un cours vide, ou avec un bloc incomplet, ne se publie pas. */
export async function publierCours(etablissementId: string, enseignantId: string, coursId: string): Promise<Resultat<{ numero: number }> | { ok: false; erreur: "incomplet"; probleme: ProblemePublication }> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, enseignantId, statut: { not: "ARCHIVE" } }, select: { id: true, titre: true, titreAr: true, contenu: true, updatedAt: true } });
  if (!cours) return echec("introuvable");
  const contenu = lireContenu(cours.contenu);
  if (contenu.length === 0) return echec("vide");
  const probleme = problemeDePublication(contenu);
  if (probleme) return { ok: false, erreur: "incomplet", probleme };
  try {
    return await prisma.$transaction(async (tx) => {
      const derniere = await tx.versionCours.findFirst({ where: { coursId }, orderBy: { numero: "desc" }, select: { numero: true } });
      const numero = (derniere?.numero ?? 0) + 1;
      await tx.versionCours.create({ data: { coursId, numero, titre: cours.titre, titreAr: cours.titreAr, contenu: contenu as Prisma.InputJsonValue } });
      // La date de modification ne bouge pas : le studio ouvert s'en sert pour repérer un autre onglet.
      await tx.cours.update({ where: { id: coursId }, data: { statut: "PUBLIE", updatedAt: cours.updatedAt } });
      return reussi({ numero });
    });
  } catch (e) {
    // Deux publications au même instant : la seconde est refusée.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return echec("conflit");
    throw e;
  }
}

/** Versions publiées d'un cours de l'enseignant, la plus récente d'abord. */
export async function versionsDuCours(etablissementId: string, enseignantId: string, coursId: string) {
  return prisma.versionCours.findMany({ where: { coursId, cours: { etablissementId, enseignantId } }, orderBy: { numero: "desc" }, take: 50, select: { id: true, numero: true, titre: true, publieLe: true } });
}

/**
 * Restaure une version publiée dans le brouillon du cours (titre et contenu).
 * Les devoirs déjà donnés gardent leur version ; l'enseignant republie s'il veut
 * la donner de nouveau.
 */
export async function restaurerVersion(etablissementId: string, enseignantId: string, coursId: string, versionId: string): Promise<Resultat<{ enregistreLe: string }>> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const version = await prisma.versionCours.findFirst({ where: { id: versionId, coursId, cours: { etablissementId, enseignantId, statut: { not: "ARCHIVE" } } }, select: { titre: true, titreAr: true, contenu: true } });
  if (!version) return echec("introuvable");
  const apres = await prisma.cours.update({ where: { id: coursId }, data: { titre: version.titre, titreAr: version.titreAr, contenu: lireContenu(version.contenu) as Prisma.InputJsonValue }, select: { updatedAt: true } });
  return reussi({ enregistreLe: apres.updatedAt.toISOString() });
}

/**
 * Copie d'un cours qu'il peut lire (le sien, un cours co-édité, ou un cours
 * partagé par un collègue), en brouillon à son nom : le contenu actuel, sans
 * versions, devoirs, partage ni co-éditeurs. L'original ne change pas.
 */
export async function dupliquerCours(etablissementId: string, enseignantId: string, coursId: string, suffixe: string): Promise<Resultat<{ id: string }>> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, OR: [{ enseignantId }, { statut: { not: "ARCHIVE" }, OR: [{ coEditeurs: { some: { enseignantId } } }, { partage: "ETABLISSEMENT" }] }] }, select: { matiereId: true, niveauId: true, titre: true, titreAr: true, langue: true, contenu: true } });
  if (!cours) return echec("introuvable");
  if ((await prisma.cours.count({ where: { etablissementId, enseignantId } })) >= COURS_MAX_PAR_ENSEIGNANT) return echec("trop");
  const copie = await prisma.cours.create({
    data: { etablissementId, enseignantId, matiereId: cours.matiereId, niveauId: cours.niveauId, langue: cours.langue, titre: titreDeCopie(cours.titre, suffixe), titreAr: cours.titreAr ? titreDeCopie(cours.titreAr, suffixe) : null, contenu: lireContenu(cours.contenu) as Prisma.InputJsonValue },
    select: { id: true },
  });
  return reussi(copie);
}

/** Archive un cours (il quitte la bibliothèque) ou le ressort des archives, en brouillon ou publié selon ses versions. */
export async function archiverCours(etablissementId: string, enseignantId: string, coursId: string, archive: boolean): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, enseignantId }, select: { _count: { select: { versions: true } } } });
  if (!cours) return echec("introuvable");
  await prisma.cours.update({ where: { id: coursId }, data: { statut: archive ? "ARCHIVE" : cours._count.versions > 0 ? "PUBLIE" : "BROUILLON" } });
  return reussi(undefined);
}

// ── Direction : outils du studio ──

/** Outils de l'établissement et leur état (direction). */
export async function lireOutilsStudio(etablissementId: string) {
  const etablissement = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { outilsStudio: true } });
  return etablissement?.outilsStudio ?? {};
}

export async function reglerOutilsStudio(etablissementId: string, outils: Record<string, boolean>) {
  await prisma.etablissement.update({ where: { id: etablissementId }, data: { outilsStudio: outils } });
}

// ── Partage, co-édition, modèles ──

/** Un cours partagé (ou co-édité) en lecture seule : pour le voir avant de le copier. */
export async function coursEnLecture(etablissementId: string, enseignantId: string, coursId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const cours = await prisma.cours.findFirst({
    where: { id: coursId, etablissementId, statut: { not: "ARCHIVE" }, ...lisible(enseignantId) },
    select: { id: true, titre: true, titreAr: true, langue: true, enseignantId: true, matiere: MATIERE, niveau: NIVEAU, enseignant: PERSONNE, contenu: true, coEditeurs: { where: { enseignantId }, select: { enseignantId: true } } },
  });
  if (!cours) return null;
  const { coEditeurs, ...reste } = cours;
  return { ...reste, contenu: lireContenu(cours.contenu), modifiable: cours.enseignantId === enseignantId || coEditeurs.length > 0 };
}

/** Partage avec l'établissement et statut de modèle : par le propriétaire seulement. */
export async function reglerPartage(etablissementId: string, enseignantId: string, coursId: string, r: { partage: "PRIVE" | "ETABLISSEMENT"; estModele: boolean }): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, enseignantId }, select: { updatedAt: true } });
  if (!cours) return echec("introuvable");
  // Réglage fait depuis le studio ouvert : la date de modification ne bouge pas, sinon son prochain enregistrement serait pris pour un conflit.
  await prisma.cours.update({ where: { id: coursId }, data: { partage: r.partage, estModele: r.estModele, updatedAt: cours.updatedAt } });
  return reussi(undefined);
}

/** Les autres enseignants actifs de l'établissement (invitation à co-éditer). */
export function collegues(etablissementId: string, enseignantId: string) {
  return prisma.user.findMany({ where: { etablissementId, role: "ENSEIGNANT", statut: "ACTIF", id: { not: enseignantId } }, orderBy: [{ nom: "asc" }, { prenom: "asc" }], take: 300, select: PERSONNE.select });
}

/** Invite un collègue à modifier le cours (ou retire l'invitation) : par le propriétaire seulement. */
export async function reglerCoEditeur(etablissementId: string, enseignantId: string, coursId: string, collegueId: string, inviter: boolean): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, enseignantId }, select: { id: true } });
  if (!cours) return echec("introuvable");
  if (!inviter) {
    await prisma.coEditeurCours.deleteMany({ where: { coursId, enseignantId: collegueId } });
    return reussi(undefined);
  }
  const collegue = await prisma.user.findFirst({ where: { id: collegueId, etablissementId, role: "ENSEIGNANT", statut: "ACTIF", NOT: { id: enseignantId } }, select: { id: true } });
  if (!collegue) return echec("introuvable");
  await prisma.coEditeurCours.upsert({ where: { coursId_enseignantId: { coursId, enseignantId: collegueId } }, create: { coursId, enseignantId: collegueId }, update: {} });
  return reussi(undefined);
}

/** Modèles proposés à l'enseignant : les siens, et ceux que ses collègues partagent avec l'établissement. */
export async function modelesDisponibles(etablissementId: string, enseignantId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  return prisma.cours.findMany({
    where: { etablissementId, estModele: true, statut: { not: "ARCHIVE" }, OR: [{ enseignantId }, { partage: "ETABLISSEMENT" }] },
    orderBy: [{ matiere: { nom: "asc" } }, { titre: "asc" }],
    take: 100,
    select: { id: true, titre: true, titreAr: true, enseignantId: true, matiere: MATIERE, niveau: NIVEAU, enseignant: PERSONNE },
  });
}
