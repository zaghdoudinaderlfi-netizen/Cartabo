import "server-only";
import { prisma } from "./prisma";
import { aujourdHui } from "./absences-regles";
import { cleDuCours, coursSansCahier, type ErreurVisio } from "./tableau-de-bord-regles";
import { filtreEnCours } from "./direct-regles";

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
const NOTES_AFFICHEES = 6;
const TRAVAUX_AFFICHES = 6;

const MATIERE = { select: { id: true, nom: true, nomAr: true } } as const;

/** Les outils d'enseignement (classe à distance, outils par matière) sont réservés à la formule « gestion + outils avancés ». */
export async function outilsAvancesOuverts(etablissementId: string): Promise<boolean> {
  const etablissement = await prisma.etablissement.findUnique({ where: { id: etablissementId }, select: { formule: true } });
  return etablissement?.formule === "GESTION_AVANCEE";
}

/** Ce que l'enseignant a devant lui aujourd'hui, d'après ses appels, son cahier et ses notes. */
export async function tableauDeBordEnseignant(etablissementId: string, enseignantId: string) {
  const jour = aujourdHui();
  const depuis = new Date(jour.getTime() - JOURS_DE_RAPPEL * JOUR_MS);

  const [outilsAvances, enseignements, appels, seances, evaluations, travaux] = await Promise.all([
    outilsAvancesOuverts(etablissementId),
    prisma.enseignement.findMany({
      where: { enseignantId, classe: { etablissementId, anneeScolaire: { courante: true } } },
      orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }, { matiere: { nom: "asc" } }],
      select: {
        id: true,
        lienVisio: true,
        classe: { select: { id: true, nom: true, _count: { select: { eleves: true } } } },
        matiere: MATIERE,
        creneauxEdt: { select: { jour: true, heure: true } },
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
      take: 30,
      select: { id: true, pourLe: true, description: true, seance: { select: { classe: { select: { id: true, nom: true } }, matiere: MATIERE } } },
    }),
  ]);

  const appelsDuJour = new Set(appels.filter((a) => a.matiereId && a.date.getTime() === jour.getTime()).map((a) => cleDuCours(a.classeId, a.matiereId!, a.date)));
  const seancesDuJour = new Set(seances.filter((s) => s.date.getTime() === jour.getTime()).map((s) => cleDuCours(s.classeId, s.matiereId, s.date)));

  // Emploi du temps : 1 = lundi … 6 = samedi. Les cours du jour passent en tête, dans l'ordre des heures.
  const jourDeSemaine = jour.getUTCDay();
  const cours = enseignements
    .map(({ creneauxEdt, ...e }) => {
      const cle = cleDuCours(e.classe.id, e.matiere.id, jour);
      const heures = creneauxEdt.filter((c) => c.jour === jourDeSemaine).map((c) => c.heure).sort((x, y) => x - y);
      return { ...e, lienVisio: outilsAvances ? e.lienVisio : null, appelFait: appelsDuJour.has(cle), cahierFait: seancesDuJour.has(cle), heures };
    })
    .sort((x, y) => (x.heures[0] ?? 99) - (y.heures[0] ?? 99));
  const cahiersACompleter = coursSansCahier(appels, seances);
  const notesASaisir = evaluations
    .filter((e) => e.classe._count.eleves > 0 && e._count.notes < e.classe._count.eleves)
    .map((e) => ({ id: e.id, titre: e.titre, date: e.date, classe: e.classe, matiere: e.matiere, saisies: e._count.notes, attendues: e.classe._count.eleves }));

  // Le même contenu, rangé par matière enseignée (dans l'ordre alphabétique des matières).
  const matieres = [...new Map(cours.map((c) => [c.matiere.id, c.matiere])).values()]
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    .map((matiere) => ({
      matiere,
      cours: cours.filter((c) => c.matiere.id === matiere.id),
      cahiersACompleter: cahiersACompleter.filter((a) => a.matiereId === matiere.id),
      notesASaisir: notesASaisir.filter((e) => e.matiere.id === matiere.id).slice(0, NOTES_AFFICHEES),
      travaux: travaux.filter((x) => x.seance.matiere.id === matiere.id),
    }));

  return { jour, outilsAvances, cours, cahiersACompleter, notesASaisir: notesASaisir.slice(0, NOTES_AFFICHEES), travaux: travaux.slice(0, TRAVAUX_AFFICHES), matieres };
}

export type TableauEnseignant = Awaited<ReturnType<typeof tableauDeBordEnseignant>>;
export type GroupeMatiere = TableauEnseignant["matieres"][number];

/** Règle (ou retire, avec null) le lien de visioconférence d'un cours de l'enseignant. */
export async function reglerLienVisio(etablissementId: string, enseignantId: string, enseignementId: string, lien: string | null): Promise<Resultat> {
  if (!(await outilsAvancesOuverts(etablissementId))) return { ok: false, erreur: "formule" };
  const { count } = await prisma.enseignement.updateMany({
    where: { id: enseignementId, enseignantId, classe: { etablissementId } },
    data: { lienVisio: lien },
  });
  return count === 1 ? { ok: true } : { ok: false, erreur: "introuvable" };
}

/** Salles d'une classe ; `enDirect` dit si l'enseignant y a ouvert un cours en ce moment (lib/direct.ts). */
async function liensDeLaClasse(etablissementId: string, classeId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return [];
  const salles = await prisma.enseignement.findMany({
    where: { classeId, lienVisio: { not: null }, classe: { etablissementId }, enseignant: { etablissementId, statut: "ACTIF" } },
    orderBy: { matiere: { nom: "asc" } },
    select: {
      id: true,
      lienVisio: true,
      matiere: MATIERE,
      enseignant: { select: { nom: true, prenom: true, nomAr: true, prenomAr: true } },
      _count: { select: { coursEnDirect: { where: filtreEnCours(new Date()) } } },
    },
  });
  return salles.map(({ _count, ...salle }) => ({ ...salle, enDirect: _count.coursEnDirect > 0 }));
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

/**
 * Listes d'élèves des classes où l'enseignant porte cette matière, pour les
 * outils de classe (tirage au sort, groupes). Null hors formule, ou s'il
 * n'enseigne pas cette matière. Seuls les comptes actifs y figurent.
 */
export async function listesDeLaMatiere(etablissementId: string, enseignantId: string, matiereId: string) {
  if (!(await outilsAvancesOuverts(etablissementId))) return null;
  const enseignements = await prisma.enseignement.findMany({
    where: { enseignantId, matiereId, classe: { etablissementId, anneeScolaire: { courante: true } } },
    orderBy: [{ classe: { niveau: { ordre: "asc" } } }, { classe: { nom: "asc" } }],
    select: {
      matiere: MATIERE,
      classe: {
        select: {
          id: true,
          nom: true,
          eleves: {
            where: { etablissementId, role: "ELEVE", statut: "ACTIF" },
            orderBy: [{ nom: "asc" }, { prenom: "asc" }],
            select: { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true },
          },
        },
      },
    },
  });
  if (enseignements.length === 0) return null;
  return { matiere: enseignements[0].matiere, classes: enseignements.map((e) => e.classe) };
}
