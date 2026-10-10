import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { choisirClasses } from "./ressources-regles";
import { nettoyerHtmlFiche } from "./sanitize-html";
import { adresseDEnvoi, adressesDeLecture, retirerDuStockage, tailleDansLeStockage } from "./cours-stockage";
import {
  FICHES_MAX,
  LONGUEUR_MAX_COMMENTAIRE,
  PAGES_MAX,
  TAILLE_MAX_HTML,
  TAILLE_MAX_PAGE,
  cheminDeLaFiche,
  corriger,
  dossierDeLaFiche,
  lireValeurs,
  lireZones,
  pagesEnregistrees,
  zonesEnregistrees,
  zonesRemplies,
  type ErreurFiche,
  type FicheSaisie,
  type PageImage,
  type Valeurs,
  type Zone,
} from "./fiches-interactives-regles";

// Documents interactifs : l'enseignant part d'un PDF, d'images, d'un Word ou
// d'une page HTML et y pose des zones (écrire, compléter, cocher, colorier,
// relier) ; les élèves des classes concernées remplissent le document et le
// rendent ; l'enseignant relit chaque compte rendu.
//
// Règles vérifiées par tests/fiches-interactives-acces.test.ts :
//  - formule : rien n'est lu ni écrit hors de « gestion + outils avancés » ;
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant ne voit et ne modifie que SES documents, pour
//    une matière et des classes de ses enseignements, et ne lit que les comptes
//    rendus de ses classes ; un élève ne voit que les documents PUBLIÉS
//    proposés à sa classe, et n'écrit que SON compte rendu, tant qu'il ne l'a
//    pas rendu ;
//  - les réponses attendues ne partent vers l'élève qu'une fois son compte
//    rendu remis.

type Refus = { ok: false; erreur: ErreurFiche };
type Resultat = { ok: true } | Refus;
const echec = (erreur: ErreurFiche): Refus => ({ ok: false, erreur });

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;
const NOM = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
/** Durée de validité des adresses d'images de page (le temps d'une séance de travail). */
const VALIDITE_PAGES_S = 4 * 3600;

function classesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  return prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: { matiere: MATIERE, classe: { select: { id: true, nom: true } } },
  });
}

export type PageAffichee = { adresse: string | null; largeur: number; hauteur: number };
/** Les pages d'un document telles qu'un écran les affiche : une adresse de lecture signée par image. */
async function pagesAffichees(pages: PageImage[]): Promise<PageAffichee[]> {
  const adresses = await adressesDeLecture(pages.map((p) => p.chemin), VALIDITE_PAGES_S);
  return pages.map((p, i) => ({ adresse: adresses[i], largeur: p.largeur, hauteur: p.hauteur }));
}
const nbPages = (fiche: { source: string; pages: unknown }) => (fiche.source === "HTML" ? 1 : pagesEnregistrees(fiche.pages).length);
const aDuContenu = (fiche: { source: string; html: string; pages: unknown }) => (fiche.source === "HTML" ? fiche.html.trim() !== "" : pagesEnregistrees(fiche.pages).length > 0);
/** Valeurs relues depuis la base, d'après les zones actuelles du document. */
const valeursDe = (brut: unknown, zones: Zone[], pages: number): Valeurs => lireValeurs(brut, zones, pages);

// ── Enseignant ──────────────────────────────────────────────────────

/** Les documents de l'enseignant pour une matière, les plus récents d'abord. Null hors formule, ou s'il n'enseigne pas cette matière. */
export async function fichesDeLEnseignant(etablissementId: string, enseignantId: string, matiereId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, matiereId);
  if (enseignements.length === 0) return null;
  const fiches = await prisma.fiche.findMany({
    where: { etablissementId, enseignantId, matiereId },
    orderBy: { createdAt: "desc" },
    select: { id: true, titre: true, publie: true, source: true, html: true, pages: true, zones: true, classes: { select: { classeId: true } }, reponses: { select: { rendueLe: true } } },
  });
  return {
    matiere: enseignements[0].matiere,
    classes: enseignements.map((e) => e.classe),
    fiches: fiches.map((f) => ({
      id: f.id,
      titre: f.titre,
      publie: f.publie,
      source: f.source,
      pret: aDuContenu(f),
      classeIds: f.classes.map((c) => c.classeId),
      zones: zonesEnregistrees(f.zones, nbPages(f)).length,
      commences: f.reponses.length,
      rendus: f.reponses.filter((r) => r.rendueLe).length,
    })),
  };
}

/** Nombre de documents de l'enseignant, matière par matière (toutes ses matières de l'année). Vide hors formule. */
export async function matieresAvecFiches(etablissementId: string, enseignantId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const [enseignements, fiches] = await Promise.all([
    prisma.enseignement.findMany({ where: { enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } }, orderBy: { matiere: { nom: "asc" } }, select: { matiere: MATIERE } }),
    prisma.fiche.findMany({ where: { etablissementId, enseignantId }, select: { matiereId: true, publie: true } }),
  ]);
  const matieres = [...new Map(enseignements.map((e) => [e.matiere.id, e.matiere])).values()];
  return matieres.map((matiere) => {
    const siennes = fiches.filter((f) => f.matiereId === matiere.id);
    return { matiere, fiches: siennes.length, publiees: siennes.filter((f) => f.publie).length };
  });
}

/**
 * Crée un document, en brouillon. « HTML » : le texte (Word converti dans le
 * navigateur, ou page HTML) est nettoyé ici avant d'être gardé. « PAGES » : le
 * document est créé vide, ses images de page sont déposées ensuite.
 */
export async function creerFiche(
  etablissementId: string,
  enseignantId: string,
  saisie: FicheSaisie & { matiereId: string; classeIds: string[]; source: "HTML" | "PAGES"; html: string }
): Promise<{ ok: true; ficheId: string } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, saisie.matiereId);
  if (enseignements.length === 0) return echec("introuvable");
  const choix = choisirClasses(saisie.classeIds, enseignements.map((e) => e.classe.id));
  if ("erreur" in choix) return echec("classeInconnue");

  let html = "";
  if (saisie.source === "HTML") {
    if (saisie.html.length > TAILLE_MAX_HTML * 2) return echec("documentTropLong");
    html = await nettoyerHtmlFiche(saisie.html);
    if (!html.replace(/<[^>]*>/g, "").trim() && !html.includes("<img")) return echec("documentVide");
    if (html.length > TAILLE_MAX_HTML) return echec("documentTropLong");
  }
  const where = { etablissementId, enseignantId, matiereId: saisie.matiereId };
  if ((await prisma.fiche.count({ where })) >= FICHES_MAX) return echec("trop");
  const fiche = await prisma.fiche.create({
    data: { ...where, titre: saisie.titre, consigne: saisie.consigne, source: saisie.source, html, classes: { create: choix.classeIds.map((classeId) => ({ classeId })) } },
    select: { id: true },
  });
  return { ok: true, ficheId: fiche.id };
}

/** Son propre document, ou null. */
function saFiche(etablissementId: string, enseignantId: string, ficheId: string) {
  return prisma.fiche.findFirst({ where: { id: ficheId, etablissementId, enseignantId }, select: { id: true, source: true, html: true, pages: true, zones: true, matiereId: true } });
}

/** Adresse d'envoi signée pour une image de page d'un document « PAGES » de l'enseignant. */
export async function preparerPage(etablissementId: string, enseignantId: string, ficheId: string): Promise<{ ok: true; adresse: string; chemin: string } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fiche = await saFiche(etablissementId, enseignantId, ficheId);
  if (!fiche || fiche.source !== "PAGES") return echec("introuvable");
  try {
    const chemin = `${dossierDeLaFiche(etablissementId, fiche.id)}${randomUUID()}.webp`;
    return { ok: true, adresse: await adresseDEnvoi(chemin), chemin };
  } catch (e) {
    console.error("[fiches] envoi d'une page :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
}

/**
 * Enregistre les pages qu'un enseignant vient de déposer pour son document.
 * Chaque chemin doit être dans le dossier du document ; la taille est relue
 * dans le stockage. Les pages remplacées quittent le stockage, et les zones
 * posées sur une page qui n'existe plus sont retirées.
 */
export async function enregistrerPages(etablissementId: string, enseignantId: string, ficheId: string, brut: unknown): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fiche = await saFiche(etablissementId, enseignantId, ficheId);
  if (!fiche || fiche.source !== "PAGES") return echec("introuvable");
  const pages = pagesEnregistrees(brut);
  if (!Array.isArray(brut) || pages.length !== brut.length || pages.length === 0) return echec("pageInvalide");
  if (pages.length > PAGES_MAX) return echec("pagesTrop");
  if (pages.some((p) => !cheminDeLaFiche(p.chemin, etablissementId, fiche.id)) || new Set(pages.map((p) => p.chemin)).size !== pages.length) return echec("pageInvalide");
  try {
    for (const page of pages) {
      const taille = await tailleDansLeStockage(page.chemin);
      if (taille === null || taille <= 0 || taille > TAILLE_MAX_PAGE) {
        await retirerDuStockage(pages.map((p) => p.chemin));
        return echec("pageInvalide");
      }
    }
  } catch (e) {
    console.error("[fiches] enregistrement des pages :", e instanceof Error ? e.message : e);
    return echec("stockage");
  }
  const gardees = new Set(pages.map((p) => p.chemin));
  const anciennes = pagesEnregistrees(fiche.pages).map((p) => p.chemin).filter((c) => !gardees.has(c));
  const propres = pages.map((p) => ({ chemin: p.chemin, largeur: Math.round(p.largeur), hauteur: Math.round(p.hauteur) }));
  await prisma.fiche.update({ where: { id: fiche.id }, data: { pages: propres, zones: zonesEnregistrees(fiche.zones, pages.length) } });
  await retirerDuStockage(anciennes);
  return { ok: true };
}

/** Un document de l'enseignant, avec son contenu et ses zones, pour l'éditeur. Null hors formule, ou si ce n'est pas le sien. */
export async function ficheAModifier(etablissementId: string, enseignantId: string, ficheId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const fiche = await prisma.fiche.findFirst({
    where: { id: ficheId, etablissementId, enseignantId },
    select: { id: true, titre: true, consigne: true, publie: true, source: true, html: true, pages: true, zones: true, matiere: MATIERE, classes: { select: { classeId: true } }, _count: { select: { reponses: true } } },
  });
  if (!fiche) return null;
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, fiche.matiere.id);
  const pages = pagesEnregistrees(fiche.pages);
  return {
    id: fiche.id,
    titre: fiche.titre,
    consigne: fiche.consigne,
    publie: fiche.publie,
    source: fiche.source,
    html: fiche.html,
    pages: await pagesAffichees(pages),
    zones: zonesEnregistrees(fiche.zones, nbPages(fiche)),
    pret: aDuContenu(fiche),
    matiere: fiche.matiere,
    classeIds: fiche.classes.map((c) => c.classeId),
    classes: enseignements.map((e) => e.classe),
    reponses: fiche._count.reponses,
  };
}

/** Modifie le titre, la consigne et les classes d'un document de l'enseignant. */
export async function enregistrerReglages(etablissementId: string, enseignantId: string, saisie: FicheSaisie & { id: string; classeIds: string[] }): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fiche = await saFiche(etablissementId, enseignantId, saisie.id);
  if (!fiche) return echec("introuvable");
  const enseignements = await classesDeLaMatiere(etablissementId, enseignantId, fiche.matiereId);
  const choix = choisirClasses(saisie.classeIds, enseignements.map((e) => e.classe.id));
  if ("erreur" in choix) return echec("classeInconnue");
  await prisma.$transaction([
    prisma.ficheClasse.deleteMany({ where: { ficheId: fiche.id } }),
    prisma.fiche.update({ where: { id: fiche.id }, data: { titre: saisie.titre, consigne: saisie.consigne, classes: { create: choix.classeIds.map((classeId) => ({ classeId })) } } }),
  ]);
  return { ok: true };
}

/** Enregistre les zones posées par l'enseignant sur son document. */
export async function enregistrerZones(etablissementId: string, enseignantId: string, ficheId: string, brut: unknown): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fiche = await saFiche(etablissementId, enseignantId, ficheId);
  if (!fiche) return echec("introuvable");
  const lecture = lireZones(brut, nbPages(fiche));
  if ("erreur" in lecture) return echec(lecture.erreur);
  await prisma.fiche.update({ where: { id: fiche.id }, data: { zones: lecture.zones } });
  return { ok: true };
}

/** Publie un document de l'enseignant (il lui faut un contenu), ou le repasse en brouillon. */
export async function publierFiche(etablissementId: string, enseignantId: string, ficheId: string, publie: boolean): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fiche = await saFiche(etablissementId, enseignantId, ficheId);
  if (!fiche) return echec("introuvable");
  if (publie && !aDuContenu(fiche)) return echec("sansContenu");
  await prisma.fiche.update({ where: { id: fiche.id }, data: { publie } });
  return { ok: true };
}

/** Supprime un document de l'enseignant, ses images de page et les comptes rendus des élèves. */
export async function supprimerFiche(etablissementId: string, enseignantId: string, ficheId: string): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fiche = await saFiche(etablissementId, enseignantId, ficheId);
  if (!fiche) return echec("introuvable");
  await prisma.fiche.delete({ where: { id: fiche.id } });
  await retirerDuStockage(pagesEnregistrees(fiche.pages).map((p) => p.chemin));
  return { ok: true };
}

/** Les classes d'un document où l'enseignant porte toujours la matière, et leurs élèves actifs. */
async function elevesDeLaFiche(etablissementId: string, enseignantId: string, fiche: { matiereId: string; classes: { classeId: string }[] }) {
  const proposees = new Set(fiche.classes.map((c) => c.classeId));
  const classes = (await classesDeLaMatiere(etablissementId, enseignantId, fiche.matiereId)).map((e) => e.classe).filter((c) => proposees.has(c.id));
  const eleves = await prisma.user.findMany({
    where: { etablissementId, role: "ELEVE", statut: "ACTIF", classeId: { in: classes.map((c) => c.id) } },
    orderBy: [{ nom: "asc" }, { prenom: "asc" }],
    select: { id: true, classeId: true, ...NOM },
  });
  return { classes, eleves };
}

/**
 * Comptes rendus d'un document de l'enseignant, classe par classe : pour chaque
 * élève, où il en est (pas commencé, en cours, rendu) et son résultat sur les
 * zones corrigées automatiquement. Null hors formule, ou si ce n'est pas son document.
 */
export async function rendusDeLaFiche(etablissementId: string, enseignantId: string, ficheId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const fiche = await prisma.fiche.findFirst({
    where: { id: ficheId, etablissementId, enseignantId },
    select: { id: true, titre: true, publie: true, source: true, pages: true, zones: true, matiereId: true, matiere: MATIERE, classes: { select: { classeId: true } } },
  });
  if (!fiche) return null;
  const { classes, eleves } = await elevesDeLaFiche(etablissementId, enseignantId, fiche);
  const reponses = await prisma.reponseFiche.findMany({ where: { ficheId: fiche.id, etablissementId, eleveId: { in: eleves.map((e) => e.id) } }, select: { eleveId: true, valeurs: true, rendueLe: true, updatedAt: true, commentaire: true } });
  const pages = nbPages(fiche);
  const zones = zonesEnregistrees(fiche.zones, pages);
  return {
    fiche: { id: fiche.id, titre: fiche.titre, publie: fiche.publie, matiere: fiche.matiere, zones: zones.length, corrigees: zones.filter((z) => z.attendu).length },
    classes: classes.map((classe) => ({
      ...classe,
      eleves: eleves
        .filter((e) => e.classeId === classe.id)
        .map(({ classeId: _classeId, ...eleve }) => {
          const reponse = reponses.find((r) => r.eleveId === eleve.id);
          if (!reponse) return { eleve, etat: "absent" as const, remplies: 0, justes: 0, total: 0, rendueLe: null, majLe: null, commente: false };
          const valeurs = valeursDe(reponse.valeurs, zones, pages);
          const { justes, total } = corriger(zones, valeurs);
          return { eleve, etat: reponse.rendueLe ? ("rendu" as const) : ("enCours" as const), remplies: zonesRemplies(valeurs), justes, total, rendueLe: reponse.rendueLe, majLe: reponse.updatedAt, commente: reponse.commentaire !== "" };
        }),
    })),
  };
}

/** Le compte rendu d'un élève pour un document de l'enseignant : le document, ce que l'élève a saisi, la correction. Null si ce n'est pas son document, ou pas un élève de ses classes. */
export async function renduDeLEleve(etablissementId: string, enseignantId: string, ficheId: string, eleveId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const fiche = await prisma.fiche.findFirst({
    where: { id: ficheId, etablissementId, enseignantId },
    select: { id: true, titre: true, source: true, html: true, pages: true, zones: true, matiereId: true, matiere: MATIERE, classes: { select: { classeId: true } } },
  });
  if (!fiche) return null;
  const { eleves } = await elevesDeLaFiche(etablissementId, enseignantId, fiche);
  const eleve = eleves.find((e) => e.id === eleveId);
  if (!eleve) return null;
  const reponse = await prisma.reponseFiche.findUnique({ where: { ficheId_eleveId: { ficheId: fiche.id, eleveId } }, select: { valeurs: true, rendueLe: true, commentaire: true, updatedAt: true } });
  const pages = nbPages(fiche);
  const zones = zonesEnregistrees(fiche.zones, pages);
  const valeurs = valeursDe(reponse?.valeurs, zones, pages);
  const { classeId: _classeId, ...identite } = eleve;
  return {
    fiche: { id: fiche.id, titre: fiche.titre, source: fiche.source, html: fiche.html, pages: await pagesAffichees(pagesEnregistrees(fiche.pages)), zones, matiere: fiche.matiere },
    eleve: identite,
    commence: !!reponse,
    valeurs,
    correction: corriger(zones, valeurs),
    rendueLe: reponse?.rendueLe ?? null,
    majLe: reponse?.updatedAt ?? null,
    commentaire: reponse?.commentaire ?? "",
  };
}

/**
 * L'enseignant laisse un mot sur le compte rendu d'un élève de ses classes, ou
 * le lui rouvre (`rouvrir`) pour qu'il puisse le corriger.
 */
export async function annoterRendu(etablissementId: string, enseignantId: string, ficheId: string, eleveId: string, action: { commentaire: string } | { rouvrir: true }): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const fiche = await prisma.fiche.findFirst({ where: { id: ficheId, etablissementId, enseignantId }, select: { id: true, matiereId: true, classes: { select: { classeId: true } } } });
  if (!fiche) return echec("introuvable");
  const { eleves } = await elevesDeLaFiche(etablissementId, enseignantId, fiche);
  if (!eleves.some((e) => e.id === eleveId)) return echec("introuvable");
  if ("commentaire" in action && action.commentaire.length > LONGUEUR_MAX_COMMENTAIRE) return echec("commentaireTropLong");
  const { count } = await prisma.reponseFiche.updateMany({ where: { ficheId: fiche.id, eleveId, etablissementId }, data: "rouvrir" in action ? { rendueLe: null } : { commentaire: action.commentaire } });
  return count === 1 ? { ok: true } : echec("introuvable");
}

// ── Élève ───────────────────────────────────────────────────────────

/** Ce qu'un document doit vérifier pour être montré à une classe (que l'enseignant y enseigne encore la matière est vérifié ensuite). */
const pourLaClasse = (etablissementId: string, classeId: string) => ({
  etablissementId,
  publie: true,
  classes: { some: { classeId, classe: { etablissementId } } },
  enseignant: { etablissementId, statut: "ACTIF" as const },
});

async function encoreEnseignes(classeId: string) {
  const enseignements = await prisma.enseignement.findMany({ where: { classeId }, select: { enseignantId: true, matiereId: true } });
  return new Set(enseignements.map((e) => `${e.enseignantId}|${e.matiereId}`));
}

async function classeDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  return eleve?.classeId ?? null;
}

/** Documents publiés pour la classe de l'élève, par matière, avec l'état de son compte rendu. */
export async function fichesDeLEleve(etablissementId: string, eleveId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId || !(await outilsAvancesOuverts(etablissementId))) return [];
  const [fiches, enseignes] = await Promise.all([
    prisma.fiche.findMany({
      where: pourLaClasse(etablissementId, classeId),
      orderBy: [{ matiere: { nom: "asc" } }, { createdAt: "desc" }],
      select: { id: true, titre: true, enseignantId: true, source: true, html: true, pages: true, matiere: MATIERE, enseignant: { select: NOM }, reponses: { where: { eleveId, etablissementId }, select: { rendueLe: true, commentaire: true } } },
    }),
    encoreEnseignes(classeId),
  ]);
  return fiches
    .filter((f) => aDuContenu(f) && enseignes.has(`${f.enseignantId}|${f.matiere.id}`))
    .map((f) => ({ id: f.id, titre: f.titre, matiere: f.matiere, enseignant: f.enseignant, etat: !f.reponses[0] ? ("absent" as const) : f.reponses[0].rendueLe ? ("rendu" as const) : ("enCours" as const), commente: !!f.reponses[0]?.commentaire }));
}

/** Un document ouvert à cette classe, avec ses réponses attendues (à ne jamais renvoyer telles quelles vers l'élève). Null sinon. */
async function ficheOuverteALaClasse(etablissementId: string, classeId: string, ficheId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const fiche = await prisma.fiche.findFirst({
    where: { id: ficheId, ...pourLaClasse(etablissementId, classeId) },
    select: { id: true, titre: true, consigne: true, source: true, html: true, pages: true, zones: true, enseignantId: true, matiere: MATIERE, enseignant: { select: NOM } },
  });
  if (!fiche || !aDuContenu(fiche) || !(await encoreEnseignes(classeId)).has(`${fiche.enseignantId}|${fiche.matiere.id}`)) return null;
  return fiche;
}

/**
 * Un document à remplir : son contenu, ses zones SANS les réponses attendues,
 * et ce que l'élève a déjà saisi. Une fois le compte rendu remis, la correction
 * automatique et le mot de l'enseignant sont joints. Null si le document n'est
 * pas ouvert à la classe de l'élève.
 */
export async function fichePourLEleve(etablissementId: string, eleveId: string, ficheId: string) {
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  const fiche = classeId ? await ficheOuverteALaClasse(etablissementId, classeId, ficheId) : null;
  if (!fiche) return null;
  const reponse = await prisma.reponseFiche.findUnique({ where: { ficheId_eleveId: { ficheId: fiche.id, eleveId } }, select: { valeurs: true, rendueLe: true, commentaire: true, etablissementId: true } });
  const pages = nbPages(fiche);
  const zones = zonesEnregistrees(fiche.zones, pages);
  const valeurs = valeursDe(reponse?.etablissementId === etablissementId ? reponse.valeurs : null, zones, pages);
  const rendue = reponse?.rendueLe ?? null;
  return {
    id: fiche.id,
    titre: fiche.titre,
    consigne: fiche.consigne,
    source: fiche.source,
    html: fiche.html,
    pages: await pagesAffichees(pagesEnregistrees(fiche.pages)),
    matiere: fiche.matiere,
    enseignant: fiche.enseignant,
    zones: zones.map((z) => ({ ...z, attendu: "" })),
    valeurs,
    rendueLe: rendue,
    correction: rendue ? corriger(zones, valeurs) : null,
    commentaire: rendue ? (reponse?.commentaire ?? "") : "",
  };
}

/**
 * L'élève enregistre ce qu'il a saisi dans un document ouvert à sa classe, et
 * le rend si `rendre` est vrai. Un compte rendu déjà remis ne se modifie plus
 * (l'enseignant peut le rouvrir).
 */
export async function enregistrerValeurs(etablissementId: string, eleveId: string, ficheId: string, brut: unknown, rendre: boolean, maintenant = new Date()): Promise<{ ok: true; rendue: boolean } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return echec("formule");
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  const fiche = classeId ? await ficheOuverteALaClasse(etablissementId, classeId, ficheId) : null;
  if (!fiche) return echec("introuvable");
  const cle = { ficheId_eleveId: { ficheId: fiche.id, eleveId } };
  const existante = await prisma.reponseFiche.findUnique({ where: cle, select: { rendueLe: true } });
  if (existante?.rendueLe) return echec("dejaRendue");
  const pages = nbPages(fiche);
  const valeurs = lireValeurs(brut, zonesEnregistrees(fiche.zones, pages), pages) as unknown as Prisma.InputJsonValue;
  const rendueLe = rendre ? maintenant : null;
  await prisma.reponseFiche.upsert({ where: cle, create: { ficheId: fiche.id, eleveId, etablissementId, valeurs, rendueLe }, update: { valeurs, rendueLe } });
  return { ok: true, rendue: rendre };
}
