import "server-only";
import { prisma } from "./prisma";
import { outilsAvancesOuverts } from "./tableau-de-bord";
import { coursEnCours, filtreEnCours, mainApres, rangerLeCours, type ErreurDirect } from "./direct-regles";
import { visioIntegree as jaasIntegree } from "./visio";
import { classeVirtuelleOuverte } from "./livekit";

/** Une salle est fournie par Cartabo (classe virtuelle LiveKit, ou à défaut JaaS) : aucun lien à coller. */
const visioIntegree = () => classeVirtuelleOuverte() || jaasIntegree();

// Cours à distance en direct : présence en ligne et mains levées.
//
// Mêmes règles que lib/tableau-de-bord.ts, vérifiées par tests/direct-acces.test.ts :
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant n'ouvre, ne suit et ne termine que ses propres
//    cours ; un élève ne rejoint que les cours de sa classe ;
//  - formule : réservé aux établissements en formule « gestion + outils
//    avancés ». Ailleurs, rien n'est lu ni enregistré.

type Refus = { ok: false; erreur: ErreurDirect };

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;
const NOMS = { nom: true, prenom: true, nomAr: true, prenomAr: true } as const;

/** Les cours de l'enseignant dans cette matière, avec leur salle et le cours en direct s'il y en a un. Null hors formule, ou s'il n'enseigne pas la matière. */
export async function coursDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string, maintenant = new Date()) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: {
      id: true,
      lienVisio: true,
      matiere: MATIERE,
      classe: { select: { id: true, nom: true } },
      coursEnDirect: { where: filtreEnCours(maintenant), orderBy: { ouvertLe: "desc" }, take: 1, select: { id: true } },
    },
  });
  if (enseignements.length === 0) return null;
  return {
    matiere: enseignements[0].matiere,
    cours: enseignements.map((e) => ({ enseignementId: e.id, classe: e.classe, lienVisio: e.lienVisio, coursId: e.coursEnDirect[0]?.id ?? null })),
  };
}

/** Ouvre un cours en direct pour un cours de l'enseignant qui a une salle. Rend le cours déjà ouvert s'il y en a un. */
export async function demarrerCours(
  etablissementId: string,
  enseignantId: string,
  enseignementId: string,
  maintenant = new Date()
): Promise<{ ok: true; coursId: string; nouveau: boolean } | Refus> {
  if (!(await outilsAvancesOuverts(etablissementId))) return { ok: false, erreur: "formule" };
  const enseignement = await prisma.enseignement.findFirst({
    where: { id: enseignementId, enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    select: { lienVisio: true },
  });
  if (!enseignement) return { ok: false, erreur: "introuvable" };
  // Avec la visio intégrée, la salle est créée par le cours : aucun lien à régler.
  if (!enseignement.lienVisio && !visioIntegree()) return { ok: false, erreur: "sansSalle" };

  const dejaOuvert = await prisma.coursEnDirect.findFirst({ where: { enseignementId, ...filtreEnCours(maintenant) }, select: { id: true } });
  if (dejaOuvert) return { ok: true, coursId: dejaOuvert.id, nouveau: false };
  // Un cours oublié, au-delà de sa durée maximale, est fermé au passage.
  await prisma.coursEnDirect.updateMany({ where: { enseignementId, fermeLe: null }, data: { fermeLe: maintenant } });
  const cours = await prisma.coursEnDirect.create({ data: { etablissementId, enseignementId, ouvertLe: maintenant }, select: { id: true } });
  return { ok: true, coursId: cours.id, nouveau: true };
}

/** Termine un cours en direct de l'enseignant. */
export async function terminerCours(etablissementId: string, enseignantId: string, coursId: string, maintenant = new Date()): Promise<{ ok: true } | Refus> {
  const { count } = await prisma.coursEnDirect.updateMany({
    where: { id: coursId, etablissementId, fermeLe: null, enseignement: { enseignantId } },
    data: { fermeLe: maintenant },
  });
  return count === 1 ? { ok: true } : { ok: false, erreur: "introuvable" };
}

/** Un cours en direct de l'enseignant : la classe, qui a rejoint, qui lève la main. Null s'il n'est pas à lui. */
export async function suiviDuCours(etablissementId: string, enseignantId: string, coursId: string, maintenant = new Date()) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const cours = await prisma.coursEnDirect.findFirst({
    where: { id: coursId, etablissementId, enseignement: { enseignantId } },
    select: {
      id: true,
      ouvertLe: true,
      fermeLe: true,
      presences: { select: { eleveId: true, vuLe: true, mainLeveeLe: true } },
      enseignement: {
        select: {
          lienVisio: true,
          matiere: MATIERE,
          classe: {
            select: {
              id: true,
              nom: true,
              eleves: {
                where: { etablissementId, role: "ELEVE", statut: "ACTIF" },
                orderBy: [{ nom: "asc" }, { prenom: "asc" }],
                select: { id: true, ...NOMS },
              },
            },
          },
        },
      },
    },
  });
  if (!cours) return null;
  const { classe, lienVisio, matiere } = cours.enseignement;
  return {
    id: cours.id,
    matiere,
    ouvertLe: cours.ouvertLe,
    lienVisio,
    classe: { id: classe.id, nom: classe.nom },
    eleves: classe.eleves,
    etat: { enCours: coursEnCours(cours, maintenant), ...rangerLeCours(classe.eleves.map((e) => e.id), cours.presences, maintenant) },
  };
}

/** Baisse la main d'un élève, ou toutes les mains (eleveId nul), dans un cours de l'enseignant. */
export async function baisserMains(etablissementId: string, enseignantId: string, coursId: string, eleveId: string | null): Promise<{ ok: true } | Refus> {
  const cours = await prisma.coursEnDirect.findFirst({ where: { id: coursId, etablissementId, enseignement: { enseignantId } }, select: { id: true } });
  if (!cours) return { ok: false, erreur: "introuvable" };
  await prisma.presenceCours.updateMany({ where: { coursId, mainLeveeLe: { not: null }, ...(eleveId ? { eleveId } : {}) }, data: { mainLeveeLe: null } });
  return { ok: true };
}

/** Classe de l'élève, s'il est actif dans cet établissement. */
async function classeDeLEleve(etablissementId: string, eleveId: string): Promise<string | null> {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE", statut: "ACTIF" }, select: { classeId: true } });
  return eleve?.classeId ?? null;
}

/** Ce qu'un cours doit vérifier pour être proposé à une classe : sa salle, et un enseignant toujours actif. */
const pourLaClasse = (etablissementId: string, classeId: string) => ({
  classeId,
  // Avec la visio intégrée, un cours en direct a toujours une salle, même sans lien.
  ...(visioIntegree() ? {} : { lienVisio: { not: null } }),
  enseignant: { etablissementId, statut: "ACTIF" as const },
});

/** Les cours en direct de la classe de l'élève, en ce moment. */
export async function coursEnDirectDeLEleve(etablissementId: string, eleveId: string, maintenant = new Date()) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return [];
  const cours = await prisma.coursEnDirect.findMany({
    where: { etablissementId, ...filtreEnCours(maintenant), enseignement: pourLaClasse(etablissementId, classeId) },
    orderBy: { ouvertLe: "asc" },
    select: {
      id: true,
      enseignement: { select: { lienVisio: true, matiere: MATIERE, enseignant: { select: NOMS } } },
      presences: { where: { eleveId }, select: { mainLeveeLe: true } },
    },
  });
  return cours.map((c) => ({
    id: c.id,
    lienVisio: c.enseignement.lienVisio,
    matiere: c.enseignement.matiere,
    enseignant: c.enseignement.enseignant,
    mainLevee: !!c.presences[0]?.mainLeveeLe,
  }));
}

/**
 * Signe de vie de la page de l'élève pendant un cours en direct de sa classe :
 * il y est noté présent, et sa main est levée ou baissée s'il le demande.
 * Null si ce cours n'est pas pour lui.
 */
export async function signalerPresence(
  etablissementId: string,
  eleveId: string,
  coursId: string,
  main: boolean | undefined,
  maintenant = new Date()
): Promise<{ enCours: boolean; mainLevee: boolean } | null> {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const classeId = await classeDeLEleve(etablissementId, eleveId);
  if (!classeId) return null;
  const cours = await prisma.coursEnDirect.findFirst({
    where: { id: coursId, etablissementId, enseignement: pourLaClasse(etablissementId, classeId) },
    select: { ouvertLe: true, fermeLe: true, presences: { where: { eleveId }, select: { mainLeveeLe: true } } },
  });
  if (!cours) return null;
  if (!coursEnCours(cours, maintenant)) return { enCours: false, mainLevee: false };

  const mainLeveeLe = mainApres(cours.presences[0]?.mainLeveeLe ?? null, main, maintenant);
  await prisma.presenceCours.upsert({
    where: { coursId_eleveId: { coursId, eleveId } },
    create: { coursId, eleveId, rejointLe: maintenant, vuLe: maintenant, mainLeveeLe },
    update: { vuLe: maintenant, mainLeveeLe },
  });
  return { enCours: true, mainLevee: !!mainLeveeLe };
}
