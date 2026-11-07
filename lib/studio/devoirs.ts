import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../prisma";
import { outilsAvancesOuverts } from "../tableau-de-bord";
import { adresseDEnvoi, adressesDeLecture, retirerDuStockage, tailleDansLeStockage } from "../cours-stockage";
import { pourEleve, mediasDuContenu } from "./blocs/registre";
import { TAILLE_MAX_MO, TYPES_MIME, fichierPermis, type PropsDepot } from "./blocs/depot/schema";
import { CHAMPS_SERVEUR, COEQUIPIERS_MAX, DEPOT_PAGE } from "./blocs/bibliotheque/schema";
import { estPageOutillee } from "./blocs/pages";
import { extensionDuNom } from "./medias";
import { adressesDesMedias } from "./medias-serveur";
import {
  correctionVisible,
  etatDevoir,
  finDuMinutage,
  noteAutomatique,
  peutRepondre,
  reglagesDuFormulaire,
  validerReponses,
  type DonnerCours,
  type Reponses,
} from "./devoirs-regles";
import { lireContenu, lirePreferencesLecture, lireReglagesDevoir, type ContenuCours, type PreferencesLecture } from "./types";

// Devoirs du studio : un cours publié donné à une classe, et les copies des
// élèves.
//  - formule : réservé à la formule « gestion + outils avancés » ;
//  - isolement : tout est lu dans l'établissement de l'appelant ;
//  - enseignant : ne donne, ne voit et ne corrige que les devoirs de SES cours,
//    à des classes où il enseigne la matière du cours ;
//  - élève : ne voit que les devoirs de SA classe déjà ouverts, et que SA copie ;
//    avant correction, le contenu lui arrive sans les bonnes réponses.
// Hors périmètre : « introuvable ». Vérifié par tests/studio-devoirs-acces.test.ts.

export type ErreurDevoir = "formule" | "introuvable" | "nonPublie" | "ferme" | "dejaRendu" | "fichierFormat" | "fichierTaille" | "fichierNombre" | "stockage" | "classe";
type Refus = { ok: false; erreur: ErreurDevoir };
const refus = (erreur: ErreurDevoir): Refus => ({ ok: false, erreur });

const PERSONNE = { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
const MATIERE = { select: { id: true, nom: true, nomAr: true, code: true } } as const;
/** Adresses de lecture des fichiers déposés par l'élève (copie ouverte). */
const VALIDITE_FICHIERS_S = 60 * 60;

// ── Enseignant ──

/** Classes de l'année où l'enseignant enseigne la matière du cours. */
function classesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  return prisma.classe.findMany({
    where: { etablissementId, anneeScolaire: { courante: true }, enseignements: { some: { enseignantId, matiereId } } },
    orderBy: [{ niveau: { ordre: "asc" } }, { nom: "asc" }],
    select: { id: true, nom: true },
  });
}

/** Ce qu'il faut pour « Donner à une classe » : le cours (publié ?) et les classes possibles. Null hors périmètre. */
export async function pourDonner(etablissementId: string, enseignantId: string, coursId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const cours = await prisma.cours.findFirst({ where: { id: coursId, etablissementId, enseignantId, statut: { not: "ARCHIVE" } }, select: { id: true, matiereId: true, _count: { select: { versions: true } } } });
  if (!cours) return null;
  return { publie: cours._count.versions > 0, classes: await classesDeLaMatiere(etablissementId, enseignantId, cours.matiereId) };
}

/** Donne la dernière version publiée du cours aux classes choisies (un devoir par classe). */
export async function donnerCours(etablissementId: string, enseignantId: string, d: DonnerCours): Promise<{ ok: true; nombre: number } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return refus("formule");
  const cours = await prisma.cours.findFirst({
    where: { id: d.coursId, etablissementId, enseignantId, statut: { not: "ARCHIVE" } },
    select: { id: true, matiereId: true, versions: { orderBy: { numero: "desc" }, take: 1, select: { id: true } } },
  });
  if (!cours) return refus("introuvable");
  const version = cours.versions[0];
  if (!version) return refus("nonPublie");
  const permises = new Set((await classesDeLaMatiere(etablissementId, enseignantId, cours.matiereId)).map((c) => c.id));
  const classeIds = [...new Set(d.classeIds)];
  if (!classeIds.every((id) => permises.has(id))) return refus("classe");
  const reglages = reglagesDuFormulaire(d) as Prisma.InputJsonValue;
  await prisma.devoirCours.createMany({
    data: classeIds.map((classeId) => ({ etablissementId, coursId: cours.id, versionId: version.id, classeId, ouvertLe: new Date(d.ouvertLe), dateLimite: d.mode === "devoir" && d.dateLimite ? new Date(d.dateLimite) : null, reglages })),
  });
  return { ok: true, nombre: classeIds.length };
}

/** Devoirs de l'enseignant (tous ses cours, ou un seul), les plus récents d'abord, avec le décompte des copies. */
export async function devoirsDeLEnseignant(etablissementId: string, enseignantId: string, coursId?: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const devoirs = await prisma.devoirCours.findMany({
    where: { etablissementId, cours: { enseignantId, ...(coursId ? { id: coursId } : {}) } },
    orderBy: { ouvertLe: "desc" },
    take: 200,
    select: {
      id: true, ouvertLe: true, dateLimite: true, reglages: true,
      cours: { select: { id: true, titre: true, titreAr: true, matiere: MATIERE } },
      version: { select: { numero: true } },
      classe: { select: { id: true, nom: true, _count: { select: { eleves: { where: { role: "ELEVE", statut: "ACTIF" } } } } } },
      copies: { select: { statut: true } },
    },
  });
  return devoirs.map(({ copies, reglages, ...d }) => ({
    ...d,
    reglages: lireReglagesDevoir(reglages),
    eleves: d.classe._count.eleves,
    commencees: copies.length,
    rendues: copies.filter((c) => c.statut !== "EN_COURS").length,
    corrigees: copies.filter((c) => c.statut === "CORRIGEE").length,
  }));
}

/** Un devoir d'un cours de l'enseignant. */
function sonDevoir(etablissementId: string, enseignantId: string, devoirId: string) {
  return prisma.devoirCours.findFirst({
    where: { id: devoirId, etablissementId, cours: { enseignantId } },
    select: {
      id: true, ouvertLe: true, dateLimite: true, reglages: true, classeId: true,
      cours: { select: { id: true, titre: true, titreAr: true, langue: true, matiere: MATIERE } },
      version: { select: { numero: true, titre: true, titreAr: true, contenu: true } },
      classe: { select: { id: true, nom: true } },
    },
  });
}

/** Ferme un devoir tout de suite (date limite à maintenant). */
export async function fermerDevoir(etablissementId: string, enseignantId: string, devoirId: string): Promise<{ ok: true } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return refus("formule");
  const devoir = await sonDevoir(etablissementId, enseignantId, devoirId);
  if (!devoir) return refus("introuvable");
  await prisma.devoirCours.update({ where: { id: devoir.id }, data: { dateLimite: new Date() } });
  return { ok: true };
}

/** Page de la bibliothèque : corrigé montré à la classe, copier-coller permis (réglages du devoir, modifiables à tout moment). */
export async function reglerPageDuDevoir(etablissementId: string, enseignantId: string, devoirId: string, r: { corrigeVisible?: boolean; collageAutorise?: boolean; groupe?: boolean }): Promise<{ ok: true } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return refus("formule");
  const devoir = await sonDevoir(etablissementId, enseignantId, devoirId);
  if (!devoir) return refus("introuvable");
  const reglages = { ...lireReglagesDevoir(devoir.reglages), ...r };
  await prisma.devoirCours.update({ where: { id: devoir.id }, data: { reglages } });
  return { ok: true };
}

/** Retire un devoir qu'aucun élève n'a encore commencé. */
export async function retirerDevoir(etablissementId: string, enseignantId: string, devoirId: string): Promise<{ ok: true } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return refus("formule");
  const devoir = await sonDevoir(etablissementId, enseignantId, devoirId);
  if (!devoir) return refus("introuvable");
  if (await prisma.copieEleve.count({ where: { devoirId } })) return refus("dejaRendu");
  await prisma.devoirCours.delete({ where: { id: devoir.id } });
  return { ok: true };
}

/** Page « Rendus » : les élèves de la classe et l'état de leur copie. */
export async function rendusDuDevoir(etablissementId: string, enseignantId: string, devoirId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const devoir = await sonDevoir(etablissementId, enseignantId, devoirId);
  if (!devoir) return null;
  const eleves = await prisma.user.findMany({
    where: { etablissementId, classeId: devoir.classeId, role: "ELEVE", statut: "ACTIF" },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: { ...PERSONNE, copiesStudio: { where: { devoirId }, select: { id: true, statut: true, note: true, noteMax: true, renduLe: true, updatedAt: true, reponses: true } } },
  });
  const { version, reglages, ...reste } = devoir;
  const contenu = lireContenu(version.contenu);
  const avecCopie = eleves.map(({ copiesStudio, ...e }) => ({ ...e, copie: copiesStudio[0] ?? null }));
  return {
    devoir: { ...reste, reglages: lireReglagesDevoir(reglages), version: { numero: version.numero, titre: version.titre, titreAr: version.titreAr } },
    contenu,
    // Les réponses ne sortent pas d'ici : seuls les chiffres du tableau de bord partent vers la page.
    eleves: avecCopie.map(({ copie, ...e }) => ({ ...e, copie: copie ? { id: copie.id, statut: copie.statut, note: copie.note, noteMax: copie.noteMax, renduLe: copie.renduLe } : null })),
    pourStats: avecCopie.map((e) => ({ id: e.id, nom: [e.prenom, e.nom].filter(Boolean).join(" "), nomAr: [e.prenomAr, e.nomAr].filter(Boolean).join(" "), copie: e.copie })),
  };
}

/** Fichiers déposés dans une copie, par bloc, avec une adresse de lecture. */
async function fichiersDeLaCopie(copieId: string) {
  const fichiers = await prisma.fichierCopie.findMany({ where: { copieId }, orderBy: { createdAt: "asc" }, select: { id: true, blocId: true, chemin: true, nom: true, taille: true, type: true } });
  const adresses = await adressesDeLecture(fichiers.map((f) => f.chemin), VALIDITE_FICHIERS_S);
  return fichiers.map((f, i) => ({ ...f, adresse: adresses[i] }));
}

/** Les réponses d'un dépôt de fichier sont les fichiers enregistrés, jamais ce que le navigateur annonce. */
function avecFichiers(contenu: ContenuCours, reponses: Reponses, fichiers: { id: string; blocId: string; chemin: string; nom: string; taille: number }[]): Reponses {
  const suite = { ...reponses };
  for (const bloc of contenu) {
    if (bloc.type !== "depot" && !estPageOutillee(bloc)) continue;
    const siens = fichiers.filter((f) => f.blocId === bloc.id).map((f) => ({ id: f.id, nom: f.nom, taille: f.taille }));
    if (estPageOutillee(bloc)) {
      // La page garde ses autres réponses (exercices, avis…) ; les fichiers viennent de la base seulement.
      const { fichiers: _anciens, ...reste } = (suite[bloc.id] ?? {}) as Record<string, unknown>;
      suite[bloc.id] = siens.length ? { ...reste, fichiers: siens } : reste;
      continue;
    }
    if (siens.length) suite[bloc.id] = { fichiers: siens };
    else delete suite[bloc.id];
  }
  return suite;
}

/** Une copie à corriger : tout le contenu (avec les bonnes réponses), les réponses, les fichiers, la note préremplie. */
export async function copiePourCorrection(etablissementId: string, enseignantId: string, devoirId: string, eleveId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const devoir = await sonDevoir(etablissementId, enseignantId, devoirId);
  if (!devoir) return null;
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, classeId: devoir.classeId, role: "ELEVE" }, select: PERSONNE });
  if (!eleve) return null;
  const copie = await prisma.copieEleve.findUnique({ where: { devoirId_eleveId: { devoirId, eleveId } }, select: { id: true, statut: true, reponses: true, note: true, noteMax: true, commentaire: true, renduLe: true, corrigeLe: true, createdAt: true } });
  const contenu = lireContenu(devoir.version.contenu);
  const fichiers = copie ? await fichiersDeLaCopie(copie.id) : [];
  const reponses = avecFichiers(contenu, validerReponses(contenu, copie?.reponses), fichiers);
  return {
    devoir: { ...devoir, reglages: lireReglagesDevoir(devoir.reglages), etat: etatDevoir(devoir, new Date()) },
    eleve,
    contenu,
    copie: copie ? { ...copie, reponses } : null,
    fichiers,
    auto: noteAutomatique(contenu, reponses),
    medias: await adressesDesMedias(etablissementId, mediasDuContenu(contenu)),
  };
}

/** Note, commentaire ; « rendre » : la copie corrigée revient à l'élève. */
export async function corrigerCopie(etablissementId: string, enseignantId: string, c: { copieId: string; note: number | null; noteMax: number | null; commentaire: string; rendre: boolean }): Promise<{ ok: true } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return refus("formule");
  const copie = await prisma.copieEleve.findFirst({ where: { id: c.copieId, etablissementId, devoir: { cours: { enseignantId } } }, select: { id: true, statut: true, devoir: { select: { ouvertLe: true, dateLimite: true } } } });
  if (!copie) return refus("introuvable");
  // Une copie encore en cours ne se corrige qu'une fois le devoir fermé.
  if (copie.statut === "EN_COURS" && etatDevoir(copie.devoir, new Date()) !== "ferme") return refus("ferme");
  await prisma.copieEleve.update({
    where: { id: copie.id },
    data: { note: c.note, noteMax: c.noteMax, commentaire: c.commentaire, ...(c.rendre ? { statut: "CORRIGEE", corrigeLe: new Date() } : {}) },
  });
  return { ok: true };
}

// ── Élève ──

async function classeDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  return eleve?.classeId ?? null;
}

/** Devoirs ouverts à la classe de l'élève, avec l'état de sa copie. */
export async function devoirsDeLEleve(etablissementId: string, eleveId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return [];
  const devoirs = await prisma.devoirCours.findMany({
    where: { etablissementId, classeId, ouvertLe: { lte: new Date() } },
    orderBy: { ouvertLe: "desc" },
    take: 100,
    select: {
      id: true, ouvertLe: true, dateLimite: true, reglages: true,
      version: { select: { titre: true, titreAr: true } },
      cours: { select: { matiere: MATIERE, enseignant: { select: PERSONNE } } },
      copies: { where: { eleveId }, select: { statut: true, note: true, noteMax: true, commentaire: true, renduLe: true } },
    },
  });
  return devoirs.map(({ copies, reglages, ...d }) => {
    const copie = copies[0] ?? null;
    // Note et commentaire : seulement une fois la copie corrigée et rendue par le prof.
    const corrigee = copie?.statut === "CORRIGEE";
    return {
      ...d,
      reglages: lireReglagesDevoir(reglages),
      copie: copie ? { statut: copie.statut, renduLe: copie.renduLe, note: corrigee ? copie.note : null, noteMax: corrigee ? copie.noteMax : null, commentaire: corrigee ? copie.commentaire : "" } : null,
      etat: etatDevoir(d, new Date()),
    };
  });
}

/**
 * Phase 2 : les travaux du Studio des enfants du parent, enfant par enfant
 * (lecture seule). Seuls les enfants liés à ce parent, dans son établissement.
 */
export async function devoirsDesEnfants(etablissementId: string, parentId: string) {
  const liens = await prisma.lienParentEleve.findMany({
    where: { parentId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } },
    orderBy: { eleve: { prenom: "asc" } },
    select: { eleve: { select: { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true, classe: { select: { nom: true } } } } },
  });
  return Promise.all(liens.map(async ({ eleve }) => ({ eleve, devoirs: await devoirsDeLEleve(etablissementId, eleve.id) })));
}

/** Le devoir de la classe de l'élève, s'il est ouvert. */
async function devoirDeLaClasse(etablissementId: string, eleveId: string, devoirId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return null;
  return prisma.devoirCours.findFirst({
    where: { id: devoirId, etablissementId, classeId, ouvertLe: { lte: new Date() } },
    select: {
      id: true, ouvertLe: true, dateLimite: true, reglages: true,
      version: { select: { titre: true, titreAr: true, contenu: true } },
      cours: { select: { langue: true, matiere: MATIERE, enseignant: { select: PERSONNE } } },
    },
  });
}

/** Tiers-temps : l'aménagement « temps majoré » validé par un enseignant. */
async function tiersTemps(eleveId: string) {
  return !!(await prisma.amenagementEleve.findFirst({ where: { eleveId, type: "TEMPS_MAJORE" }, select: { id: true } }));
}

/**
 * Le devoir pour l'élève. Ouvrir un devoir à rendre crée sa copie (le
 * minutage part de là), sauf pour un compte de démonstration (`ecrire` faux).
 * Le contenu arrive sans les bonnes réponses tant que la correction n'est pas visible.
 */
export async function devoirPourEleve(etablissementId: string, eleveId: string, devoirId: string, ecrire: boolean) {
  const devoir = await devoirDeLaClasse(etablissementId, eleveId, devoirId);
  if (!devoir) return null;
  const reglages = lireReglagesDevoir(devoir.reglages);
  const maintenant = new Date();
  const etat = etatDevoir(devoir, maintenant);
  const choix = { id: true, statut: true, reponses: true, note: true, noteMax: true, commentaire: true, renduLe: true, createdAt: true } as const;
  let copie = await prisma.copieEleve.findUnique({ where: { devoirId_eleveId: { devoirId, eleveId } }, select: choix });
  if (!copie && ecrire && reglages.mode === "devoir" && etat === "ouvert") {
    copie = await prisma.copieEleve.upsert({ where: { devoirId_eleveId: { devoirId, eleveId } }, create: { etablissementId, devoirId, eleveId }, update: {}, select: choix });
  }
  const [utilisateur, amenagements] = await Promise.all([
    prisma.user.findUnique({ where: { id: eleveId }, select: { preferencesLecture: true } }),
    prisma.amenagementEleve.findMany({ where: { eleveId }, select: { type: true } }),
  ]);
  const types = amenagements.map((a) => a.type);
  const contenuComplet = lireContenu(devoir.version.contenu);
  const statut = copie?.statut ?? "EN_COURS";
  const visible = reglages.mode === "lecture" || correctionVisible(reglages.correction, statut);
  const contenu = visible ? contenuComplet : pourEleve(contenuComplet);
  const fichiers = copie ? await fichiersDeLaCopie(copie.id) : [];
  const reponses = avecFichiers(contenuComplet, validerReponses(contenuComplet, copie?.reponses), fichiers);
  const fin = copie ? finDuMinutage(copie.createdAt, reglages.dureeMinutes, types.includes("TEMPS_MAJORE")) : null;
  return {
    id: devoir.id,
    titre: devoir.version.titre,
    titreAr: devoir.version.titreAr,
    langue: devoir.cours.langue,
    matiere: devoir.cours.matiere,
    enseignant: devoir.cours.enseignant,
    ouvertLe: devoir.ouvertLe,
    dateLimite: devoir.dateLimite,
    reglages,
    etat,
    contenu,
    correctionVisible: visible && reglages.mode === "devoir",
    copie: copie ? { statut: copie.statut, reponses, renduLe: copie.renduLe, ...(copie.statut === "CORRIGEE" ? { note: copie.note, noteMax: copie.noteMax, commentaire: copie.commentaire } : {}) } : null,
    fichiers: fichiers.map(({ id, blocId, nom, taille, adresse }) => ({ id, blocId, nom, taille, adresse })),
    peutRepondre: !!copie && peutRepondre({ statut: copie.statut, mode: reglages.mode, etat, finMinutage: fin, maintenant }),
    finMinutage: fin,
    tiersTemps: types.includes("TEMPS_MAJORE"),
    amenagements: types,
    preferences: utilisateur?.preferencesLecture == null ? null : lirePreferencesLecture(utilisateur.preferencesLecture),
    medias: await adressesDesMedias(etablissementId, mediasDuContenu(contenuComplet)),
  };
}

/** La copie de l'élève, si elle peut encore changer. */
async function copieModifiable(etablissementId: string, eleveId: string, devoirId: string) {
  const devoir = await devoirDeLaClasse(etablissementId, eleveId, devoirId);
  if (!devoir) return refus("introuvable");
  const copie = await prisma.copieEleve.findUnique({ where: { devoirId_eleveId: { devoirId, eleveId } }, select: { id: true, statut: true, createdAt: true } });
  if (!copie) return refus("introuvable");
  const reglages = lireReglagesDevoir(devoir.reglages);
  const fin = finDuMinutage(copie.createdAt, reglages.dureeMinutes, await tiersTemps(eleveId));
  const maintenant = new Date();
  if (copie.statut !== "EN_COURS") return refus("dejaRendu");
  if (!peutRepondre({ statut: copie.statut, mode: reglages.mode, etat: etatDevoir(devoir, maintenant), finMinutage: fin, maintenant })) return refus("ferme");
  return { ok: true as const, copie, contenu: lireContenu(devoir.version.contenu) };
}

/** Enregistrement automatique des réponses (les dépôts de fichiers ont leurs propres actions). */
export async function enregistrerReponses(etablissementId: string, eleveId: string, devoirId: string, reponses: unknown): Promise<{ ok: true } | Refus> {
  const c = await copieModifiable(etablissementId, eleveId, devoirId);
  if (!c.ok) return c;
  const valides = validerReponses(c.contenu.filter((b) => b.type !== "depot"), reponses);
  // Pages de la bibliothèque : groupe et fichiers sont écrits par le serveur seul, jamais par une sauvegarde.
  const pages = c.contenu.filter(estPageOutillee);
  if (pages.length) {
    const avant = await prisma.copieEleve.findUnique({ where: { id: c.copie.id }, select: { reponses: true } });
    const anciennes = validerReponses(pages, avant?.reponses);
    for (const bloc of pages) {
      const nouvelle = { ...((valides[bloc.id] ?? {}) as Record<string, unknown>) };
      const ancienne = (anciennes[bloc.id] ?? {}) as Record<string, unknown>;
      for (const champ of CHAMPS_SERVEUR) {
        if (ancienne[champ] !== undefined) nouvelle[champ] = ancienne[champ];
        else delete nouvelle[champ];
      }
      if (Object.keys(nouvelle).length) valides[bloc.id] = nouvelle;
      else delete valides[bloc.id];
    }
  }
  await prisma.copieEleve.update({ where: { id: c.copie.id }, data: { reponses: valides as Prisma.InputJsonValue } });
  return { ok: true };
}

/** « Rendre mon travail » : la copie part à l'enseignant, avec la note de la correction automatique préremplie. */
/**
 * Rend la copie. Dépôt en groupe depuis une page de la bibliothèque (si
 * l'enseignant l'a permis) : la copie de chaque coéquipier de la classe reçoit
 * les mêmes réponses et les mêmes fichiers, et est rendue en même temps ; un
 * coéquipier qui a déjà rendu garde sa copie (il est renvoyé dans `ignores`).
 */
export async function rendreCopie(etablissementId: string, eleveId: string, devoirId: string, groupe?: { blocId: string; coequipiers: string[] }): Promise<{ ok: true; ignores?: string[] } | Refus> {
  const devoir = await devoirDeLaClasse(etablissementId, eleveId, devoirId);
  if (!devoir) return refus("introuvable");
  const reglages = lireReglagesDevoir(devoir.reglages);
  if (reglages.mode !== "devoir") return refus("introuvable");
  const copie = await prisma.copieEleve.findUnique({ where: { devoirId_eleveId: { devoirId, eleveId } }, select: { id: true, statut: true, reponses: true } });
  if (!copie) return refus("introuvable");
  if (copie.statut !== "EN_COURS") return refus("dejaRendu");
  // Le minutage écoulé n'empêche pas de rendre (la copie se ferme d'elle-même) ; la date limite, si.
  if (etatDevoir(devoir, new Date()) === "ferme") return refus("ferme");
  const contenu = lireContenu(devoir.version.contenu);
  const reponses = avecFichiers(contenu, validerReponses(contenu, copie.reponses), await prisma.fichierCopie.findMany({ where: { copieId: copie.id }, select: { id: true, blocId: true, chemin: true, nom: true, taille: true } }));
  const auto = noteAutomatique(contenu, reponses);
  const note = auto.sur > 0 ? { note: auto.points, noteMax: auto.sur } : {};
  const membres = groupe?.coequipiers.length ? await coequipiersValides(etablissementId, eleveId, devoirId, contenu, reglages.groupe === true, groupe) : [];
  if (membres === null) return refus("classe");
  if (!membres.length) {
    const { count } = await prisma.copieEleve.updateMany({ where: { id: copie.id, statut: "EN_COURS" }, data: { statut: "RENDUE", renduLe: new Date(), ...note } });
    return count ? { ok: true } : refus("dejaRendu");
  }

  // ── Rendu en groupe ──
  const blocId = groupe!.blocId;
  const auteur = await prisma.user.findUniqueOrThrow({ where: { id: eleveId }, select: { id: true, nom: true, prenom: true } });
  const nomDe = (u: { nom: string; prenom: string | null }) => [u.prenom, u.nom].filter(Boolean).join(" ");
  const avecGroupe = (r: Record<string, unknown>, champ: Record<string, unknown>) => ({ ...r, [blocId]: { ...((r[blocId] ?? {}) as Record<string, unknown>), ...champ } });
  const fichiers = await prisma.fichierCopie.findMany({ where: { copieId: copie.id }, select: { blocId: true, chemin: true, nom: true, taille: true, type: true } });
  const ignores: string[] = [];
  const maintenant = new Date();
  const fait = await prisma.$transaction(async (tx) => {
    const { count } = await tx.copieEleve.updateMany({ where: { id: copie.id, statut: "EN_COURS" }, data: { statut: "RENDUE", renduLe: maintenant, ...note } });
    if (!count) return false;
    const recus: { id: string; nom: string }[] = [];
    for (const m of membres) {
      const existante = await tx.copieEleve.findUnique({ where: { devoirId_eleveId: { devoirId, eleveId: m.id } }, select: { id: true, statut: true } });
      if (existante && existante.statut !== "EN_COURS") {
        ignores.push(nomDe(m));
        continue;
      }
      // Le travail est commun ; l'avis et les parties « pas comprises » restent ceux de l'auteur.
      const travail = avecGroupe(validerReponses(contenu, copie.reponses), { groupeDe: { id: auteur.id, nom: nomDe(auteur) } });
      const { avis: _avis, difficultes: _difficultes, ...commun } = travail[blocId] as Record<string, unknown>;
      const donnees = { statut: "RENDUE" as const, renduLe: maintenant, ...note, reponses: { ...travail, [blocId]: commun } as Prisma.InputJsonValue };
      const sienne = await tx.copieEleve.upsert({ where: { devoirId_eleveId: { devoirId, eleveId: m.id } }, create: { etablissementId, devoirId, eleveId: m.id, ...donnees }, update: donnees, select: { id: true } });
      await tx.fichierCopie.deleteMany({ where: { copieId: sienne.id } });
      if (fichiers.length) await tx.fichierCopie.createMany({ data: fichiers.map((f) => ({ ...f, etablissementId, copieId: sienne.id })) });
      recus.push({ id: m.id, nom: nomDe(m) });
    }
    // La copie de l'auteur nomme les coéquipiers qui ont reçu le travail.
    if (recus.length) await tx.copieEleve.update({ where: { id: copie.id }, data: { reponses: avecGroupe(validerReponses(contenu, copie.reponses), { groupe: recus }) as Prisma.InputJsonValue } });
    return true;
  });
  return fait ? { ok: true, ignores } : refus("dejaRendu");
}

/** Coéquipiers d'un dépôt en groupe : élèves actifs de la même classe, sans l'auteur ; null si la demande n'est pas permise. */
async function coequipiersValides(etablissementId: string, eleveId: string, devoirId: string, contenu: ContenuCours, permis: boolean, groupe: { blocId: string; coequipiers: string[] }) {
  if (!permis || !contenu.some((b) => b.id === groupe.blocId && estPageOutillee(b))) return null;
  const ids = Array.from(new Set(groupe.coequipiers)).filter((id) => id !== eleveId);
  if (ids.length > COEQUIPIERS_MAX) return null;
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  const devoir = await prisma.devoirCours.findFirst({ where: { id: devoirId, etablissementId, classeId: classeId ?? "" }, select: { id: true } });
  if (!classeId || !devoir) return null;
  const membres = await prisma.user.findMany({ where: { id: { in: ids }, etablissementId, classeId, role: "ELEVE", statut: "ACTIF" }, select: { id: true, nom: true, prenom: true } });
  return membres.length === ids.length ? membres : null;
}

/** Le bloc « dépôt de fichier » du devoir. */
function blocDepot(contenu: ContenuCours, blocId: string): PropsDepot | null {
  const bloc = contenu.find((b) => b.id === blocId && (b.type === "depot" || estPageOutillee(b)));
  if (!bloc) return null;
  // Page avec les outils de Cartabo : le compte rendu déposé depuis la page (widget de dépôt).
  return bloc.type === "depot" ? (bloc.props as PropsDepot) : (DEPOT_PAGE as unknown as PropsDepot);
}

const dossierDeLaCopie = (etablissementId: string, devoirId: string, eleveId: string) => `copies/${etablissementId}/${devoirId}/${eleveId}/`;

/** Adresse d'envoi signée pour un fichier de l'élève, dans le dossier de SA copie. */
export async function preparerDepot(etablissementId: string, eleveId: string, devoirId: string, blocId: string, nom: string, taille: number): Promise<{ ok: true; adresse: string; chemin: string; type: string } | Refus> {
  const c = await copieModifiable(etablissementId, eleveId, devoirId);
  if (!c.ok) return c;
  const props = blocDepot(c.contenu, blocId);
  if (!props) return refus("introuvable");
  const permis = fichierPermis(props, nom, taille);
  if (permis) return refus(permis === "format" ? "fichierFormat" : "fichierTaille");
  if ((await prisma.fichierCopie.count({ where: { copieId: c.copie.id, blocId } })) >= props.fichiersMax) return refus("fichierNombre");
  const extension = extensionDuNom(nom);
  const type = TYPES_MIME[extension];
  if (!type) return refus("fichierFormat");
  try {
    const chemin = `${dossierDeLaCopie(etablissementId, devoirId, eleveId)}${randomUUID()}.${extension}`;
    return { ok: true, adresse: await adresseDEnvoi(chemin), chemin, type };
  } catch (e) {
    console.error("[studio] dépôt d'élève :", e instanceof Error ? e.message : e);
    return refus("stockage");
  }
}

/** Fichier déposé : vérifié (dossier de sa copie, taille réelle), puis enregistré. */
export async function confirmerDepot(etablissementId: string, eleveId: string, devoirId: string, blocId: string, chemin: string, nom: string): Promise<{ ok: true } | Refus> {
  const c = await copieModifiable(etablissementId, eleveId, devoirId);
  if (!c.ok) return c;
  const props = blocDepot(c.contenu, blocId);
  if (!props) return refus("introuvable");
  const dossier = dossierDeLaCopie(etablissementId, devoirId, eleveId);
  if (!chemin.startsWith(dossier) || !/^[\w-]+\.[a-z0-9]{1,5}$/.test(chemin.slice(dossier.length))) return refus("introuvable");
  if (fichierPermis(props, nom, 0) || !TYPES_MIME[extensionDuNom(chemin)]) return refus("fichierFormat");
  if (await prisma.fichierCopie.findFirst({ where: { chemin }, select: { id: true } })) return refus("introuvable");
  try {
    const taille = await tailleDansLeStockage(chemin);
    if (taille === null) return refus("introuvable");
    if (taille <= 0 || taille > Math.min(props.tailleMaxMo, TAILLE_MAX_MO) * 1024 * 1024) {
      await retirerDuStockage([chemin]);
      return refus("fichierTaille");
    }
    if ((await prisma.fichierCopie.count({ where: { copieId: c.copie.id, blocId } })) >= props.fichiersMax) {
      await retirerDuStockage([chemin]);
      return refus("fichierNombre");
    }
    await prisma.fichierCopie.create({ data: { etablissementId, copieId: c.copie.id, blocId, chemin, nom: nom.slice(0, 200), taille, type: TYPES_MIME[extensionDuNom(chemin)] } });
    return { ok: true };
  } catch (e) {
    console.error("[studio] dépôt d'élève :", e instanceof Error ? e.message : e);
    return refus("stockage");
  }
}

/** Retire un fichier de sa copie (tant qu'elle n'est pas rendue). */
export async function retirerDepot(etablissementId: string, eleveId: string, devoirId: string, fichierId: string): Promise<{ ok: true } | Refus> {
  const c = await copieModifiable(etablissementId, eleveId, devoirId);
  if (!c.ok) return c;
  const fichier = await prisma.fichierCopie.findFirst({ where: { id: fichierId, copieId: c.copie.id }, select: { id: true, chemin: true } });
  if (!fichier) return refus("introuvable");
  await prisma.fichierCopie.delete({ where: { id: fichier.id } });
  await retirerDuStockage([fichier.chemin]);
  return { ok: true };
}

/** Réglages de lecture de l'élève (barre d'aménagements), gardés pour son compte. */
export async function enregistrerPreferences(userId: string, preferences: PreferencesLecture) {
  await prisma.user.update({ where: { id: userId }, data: { preferencesLecture: preferences as Prisma.InputJsonValue } });
}
