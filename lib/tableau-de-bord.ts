import "server-only";
import { prisma } from "./prisma";
import { aujourdHui } from "./absences-regles";
import { cleDuCours, coursSansCahier, type ErreurVisio } from "./tableau-de-bord-regles";

// Tableau de bord de l'enseignant et « classe à distance ».
//
// Mêmes règles que lib/cahier.ts, vérifiées par tests/tableau-de-bord-acces.test.ts :
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - périmètre : un enseignant ne voit et ne règle que ses propres cours, un
//    élève ne lit que les liens de sa classe, un parent que ceux des élèves qui
//    lui sont liés ;
//  - formule : la classe à distance est réservée aux établissements en formule
//    « gestion + outils avancés ». Ailleurs, aucun lien n'est lu ni enregistré.

type Resultat = { ok: true } | { ok: false; erreur: ErreurVisio };

const JOUR_MS = 24 * 3600 * 1000;
/** Nombre de jours pendant lesquels un cahier resté vide est rappelé. */
export const JOURS_DE_RAPPEL = 7;

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;

/** La classe à distance fait partie des outils avancés : vrai seulement pour cette formule. */
export async function classeADistanceOuverte(etablissementId: string): Promise<boolean> {
  const etablissement = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { formule: true } });
  return etablissement?.formule === "GESTION_AVANCEE";
}

/** Ce que l'enseignant a devant lui aujourd'hui, d'après ses appels, son cahier et ses notes. */
export async function tableauDeBordEnseignant(etablissementId: string, enseignantId: string) {
  const jour = aujourdHui();
  const depuis = new Date(jour.getTime() - JOURS_DE_RAPPEL * JOUR_MS);

  const [classeADistance, enseignements, appels, seances, evaluations, travaux] = await Promise.all([
    classeADistanceOuverte(etablissementId),
    prisma.enseignement.findMany({
      where: { enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } },
      orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }, { matiere: { nom: "asc" } }],
      select: {
        id: true,
        lienVisio: true,
        classe: { select: { id: true, nom: true, _count: { select: { eleves: true } } } },
        matiere: MATIERE,
      },
    }),
    prisma.appel.findMany({
      where: { etablissementId, enseignantId, date: { gte: depuis, lte: jour } },
      orderBy: [{ date: "desc" }, { heure: "desc" }],
      select: { classeId: true, matiereId: true, date: true, heure: true, classe: { select: { id: true, nom: true } }, matiere: MATIERE },
    }),
    prisma.seance.findMany({
      where: { etablissementId, enseignantId, date: { gte: depuis, lte: jour } },
      select: { classeId: true, matiereId: true, date: true },
    }),
    prisma.evaluation.findMany({
      where: { etablissementId, enseignantId, classe: { anneeScolaire: { courante: true } }, periode: { cloturee: false } },
      orderBy: { date: "desc" },
      take: 40,
      select: {
        id: true,
        titre: true,
        date: true,
        classe: { select: { id: true, nom: true, _count: { select: { eleves: true } } } },
        matiere: MATIERE,
        _count: { select: { notes: { where: { OR: [{ valeur: { not: null } }, { absent: true }] } } } },
      },
    }),
    prisma.travailAFaire.findMany({
      where: { etablissementId, pourLe: { gte: jour }, seance: { enseignantId } },
      orderBy: { pourLe: "asc" },
      take: 6,
      select: { id: true, pourLe: true, description: true, seance: { select: { classe: { select: { id: true, nom: true } }, matiere: MATIERE } } },
    }),
  ]);

  const appelsDuJour = new Set(appels.filter((a) => a.matiereId && a.date.getTime() === jour.getTime()).map((a) => cleDuCours(a.classeId, a.matiereId!, a.date)));
  const seancesDuJour = new Set(seances.filter((s) => s.date.getTime() === jour.getTime()).map((s) => cleDuCours(s.classeId, s.matiereId, s.date)));

  return {
    jour,
    classeADistance,
    cours: enseignements.map((e) => {
      const cle = cleDuCours(e.classe.id, e.matiere.id, jour);
      return { ...e, lienVisio: classeADistance ? e.lienVisio : null, appelFait: appelsDuJour.has(cle), cahierFait: seancesDuJour.has(cle) };
    }),
    cahiersACompleter: coursSansCahier(appels, seances),
    notesASaisir: evaluations
      .filter((e) => e.classe._count.eleves > 0 && e._count.notes < e.classe._count.eleves)
      .slice(0, 6)
      .map((e) => ({ id: e.id, titre: e.titre, date: e.date, classe: e.classe, matiere: e.matiere, saisies: e._count.notes, attendues: e.classe._count.eleves })),
    travaux,
  };
}

/** Règle (ou retire, avec null) le lien de visioconférence d'un cours de l'enseignant. */
export async function reglerLienVisio(etablissementId: string, enseignantId: string, enseignementId: string, lien: string | null): Promise<Resultat> {
  if (!(await classeADistanceOuverte(etablissementId))) return { ok: false, erreur: "formule" };
  const { count } = await prisma.enseignement.updateMany({
    where: { id: enseignementId, enseignantId, classe: { etablissementId } },
    data: { lienVisio: lien },
  });
  return count === 1 ? { ok: true } : { ok: false, erreur: "introuvable" };
}

async function liensDeLaClasse(etablissementId: string, classeId: string) {
  if (!(await classeADistanceOuverte(etablissementId))) return [];
  return prisma.enseignement.findMany({
    where: { classeId, lienVisio: { not: null }, classe: { etablissementId }, enseignant: { etablissementId, statut: "ACTIF" } },
    orderBy: { matiere: { nom: "asc" } },
    select: { id: true, lienVisio: true, matiere: MATIERE, enseignant: { select: { nom: true, prenom: true, nomAr: true, prenomAr: true } } },
  });
}

/** Salles de visioconférence de la classe de l'élève (vide s'il n'a pas de classe). */
export async function classeADistanceDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  if (!eleve?.classeId) return [];
  return liensDeLaClasse(etablissementId, eleve.classeId);
}

/** Salles de visioconférence des classes des enfants liés à ce parent, enfant par enfant. */
export async function classeADistanceDesEnfants(etablissementId: string, parentId: string) {
  const liens = await prisma.lienParentEleve.findMany({
    where: { parentId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } },
    orderBy: { eleve: { nom: "asc" } },
    select: { eleve: { select: { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true, classeId: true } } },
  });
  return Promise.all(
    liens.map(async ({ eleve }) => ({ eleve, salles: eleve.classeId ? await liensDeLaClasse(etablissementId, eleve.classeId) : [] }))
  );
}
