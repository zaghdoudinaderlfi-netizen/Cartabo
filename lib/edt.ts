import "server-only";
import { prisma } from "./prisma";
import { aujourdHui } from "./absences-regles";
import { etatDeLAppel, jourDeLaSemaine, minutesDeTunis, seChevauchent, type CreneauSaisi, type ErreurEdt, type EtatAppel } from "./edt-regles";

// Emploi du temps de l'établissement.
//
// La direction le règle ; chaque lecture part de l'établissement du compte
// connecté, et ne montre que les classes de l'année scolaire en cours.
// Quand un enseignant a un emploi du temps, il ne fait plus l'appel que
// depuis l'un de ses créneaux, pendant le cours (regleDAppel) ; ensuite
// l'appel est verrouillé et c'est la vie scolaire qui corrige.
// Vérifié par tests/edt-acces.test.ts.

export type Resultat<T = undefined> = { ok: true; valeur: T } | { ok: false; erreur: ErreurEdt };
const echec = (erreur: ErreurEdt): { ok: false; erreur: ErreurEdt } => ({ ok: false, erreur });

const PERSONNE = { id: true, nom: true, prenom: true, nomAr: true, prenomAr: true } as const;
const DETAIL = {
  id: true,
  jour: true,
  heure: true,
  duree: true,
  salle: true,
  enseignement: {
    select: {
      id: true,
      classe: { select: { id: true, nom: true } },
      matiere: { select: { id: true, nom: true, nomAr: true } },
      enseignant: { select: PERSONNE },
    },
  },
} as const;
const DANS_L_ORDRE = [{ jour: "asc" }, { heure: "asc" }] as const;
const anneeEnCours = (etablissementId: string) => ({ etablissementId, anneeScolaire: { courante: true } });

/** Emploi du temps d'une classe de l'établissement. */
export function edtDeLaClasse(etablissementId: string, classeId: string) {
  return prisma.creneauEdt.findMany({ where: { etablissementId, enseignement: { classeId, classe: anneeEnCours(etablissementId) } }, orderBy: [...DANS_L_ORDRE], select: DETAIL });
}

/** Emploi du temps d'un enseignant : tous ses cours de la semaine. */
export function edtDeLEnseignant(etablissementId: string, enseignantId: string) {
  return prisma.creneauEdt.findMany({ where: { etablissementId, enseignement: { enseignantId, classe: anneeEnCours(etablissementId) } }, orderBy: [...DANS_L_ORDRE], select: DETAIL });
}

/** Emploi du temps d'un élève : celui de sa classe. Vide s'il n'en a pas. */
export async function edtDeLEleve(etablissementId: string, eleveId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  return eleve?.classeId ? edtDeLaClasse(etablissementId, eleve.classeId) : [];
}

/** Emploi du temps d'un enfant ; null si cet élève n'est pas lié à ce parent. */
export async function edtDeLEnfant(etablissementId: string, parentId: string, eleveId: string) {
  const lien = await prisma.lienParentEleve.findFirst({ where: { parentId, eleveId, parent: { etablissementId }, eleve: { etablissementId, role: "ELEVE" } }, select: { id: true } });
  return lien ? edtDeLEleve(etablissementId, eleveId) : null;
}

/** Les cours qu'on peut placer dans l'emploi du temps d'une classe. */
export function coursDeLaClasse(etablissementId: string, classeId: string) {
  return prisma.enseignement.findMany({
    where: { classeId, classe: anneeEnCours(etablissementId) },
    orderBy: { matiere: { nom: "asc" } },
    select: { id: true, matiere: { select: { id: true, nom: true, nomAr: true } }, enseignant: { select: PERSONNE } },
  });
}

/**
 * Ajoute un créneau. Refusé si la classe, l'enseignant ou la salle sont déjà
 * pris à cette heure : un emploi du temps ne contient pas de cours impossibles.
 */
export async function ajouterCreneau(etablissementId: string, saisie: CreneauSaisi): Promise<Resultat> {
  const enseignement = await prisma.enseignement.findFirst({
    where: { id: saisie.enseignementId, classe: anneeEnCours(etablissementId) },
    select: { id: true, classeId: true, enseignantId: true },
  });
  if (!enseignement) return echec("introuvable");

  const memeJour = await prisma.creneauEdt.findMany({
    where: { etablissementId, jour: saisie.jour, enseignement: { classe: anneeEnCours(etablissementId) } },
    select: { jour: true, heure: true, duree: true, salle: true, enseignement: { select: { classeId: true, enseignantId: true } } },
  });
  const enConflit = memeJour.filter((c) => seChevauchent(c, saisie));
  if (enConflit.some((c) => c.enseignement.classeId === enseignement.classeId)) return echec("classeOccupee");
  if (enConflit.some((c) => c.enseignement.enseignantId === enseignement.enseignantId)) return echec("enseignantOccupe");
  if (saisie.salle && enConflit.some((c) => c.salle.toLocaleLowerCase() === saisie.salle.toLocaleLowerCase())) return echec("salleOccupee");

  await prisma.creneauEdt.create({ data: { etablissementId, enseignementId: enseignement.id, jour: saisie.jour, heure: saisie.heure, duree: saisie.duree, salle: saisie.salle } });
  return { ok: true, valeur: undefined };
}

export async function supprimerCreneau(etablissementId: string, id: string): Promise<Resultat> {
  const { count } = await prisma.creneauEdt.deleteMany({ where: { id, etablissementId } });
  return count ? { ok: true, valeur: undefined } : echec("introuvable");
}

// ───────────────────────────────────────────────
//  Appel depuis l'emploi du temps
// ───────────────────────────────────────────────

/** Ce jour est-il férié ou de vacances au calendrier scolaire de l'établissement ? */
export async function estSansCours(etablissementId: string, date: Date) {
  return (await prisma.jourSansCours.count({ where: { etablissementId, debut: { lte: date }, fin: { gte: date } } })) > 0;
}

export type RefusAppel = "jourSansCours" | "horsEmploiDuTemps" | "appelPasEncore" | "appelVerrouille";

/**
 * Ce qui empêche cet enseignant de faire (ou de corriger) l'appel de ce cours
 * à cette date et cette heure. Nul : rien ne l'empêche.
 * - Sans emploi du temps (établissement qui ne l'a pas encore réglé), l'appel
 *   reste libre, comme avant.
 * - Avec un emploi du temps : seulement sur l'un de ses créneaux, le jour même,
 *   de 5 minutes avant le cours à 15 minutes après sa fin.
 */
export async function regleDAppel(
  etablissementId: string,
  enseignantId: string,
  { classeId, matiereId, date, heure }: { classeId: string; matiereId: string; date: Date; heure: number },
  maintenant: Date = new Date()
): Promise<RefusAppel | null> {
  // Jour férié ou de vacances (calendrier scolaire) : pas de cours, pas d'appel.
  if (await estSansCours(etablissementId, date)) return "jourSansCours";
  const sesCreneaux = await prisma.creneauEdt.findMany({
    where: { etablissementId, enseignement: { enseignantId, classe: anneeEnCours(etablissementId) } },
    select: { jour: true, heure: true, duree: true, enseignement: { select: { classeId: true, matiereId: true } } },
  });
  if (sesCreneaux.length === 0) return null;

  const creneau = sesCreneaux.find((c) => c.jour === jourDeLaSemaine(date) && c.heure === heure && c.enseignement.classeId === classeId && c.enseignement.matiereId === matiereId);
  if (!creneau) return "horsEmploiDuTemps";
  const jour = aujourdHui(maintenant);
  if (date.getTime() < jour.getTime()) return "appelVerrouille";
  if (date.getTime() > jour.getTime()) return "appelPasEncore";
  const etat = etatDeLAppel(creneau, minutesDeTunis(maintenant));
  return etat === "aVenir" ? "appelPasEncore" : etat === "ferme" ? "appelVerrouille" : null;
}

export type SuiviAppel = "fait" | "aFaire" | "nonFait" | "aVenir";

function suivi(fait: boolean, etat: EtatAppel): SuiviAppel {
  return fait ? "fait" : etat === "ouvert" ? "aFaire" : etat === "ferme" ? "nonFait" : "aVenir";
}

/**
 * Les cours d'une journée et l'état de leur appel : fait, à faire (le cours a
 * lieu), non fait (le cours est fini), à venir. Pour un jour passé, tout ce
 * qui n'est pas fait est « non fait ». `enseignantId` restreint à ses cours.
 */
export async function appelsDuJour(etablissementId: string, date: Date, { enseignantId }: { enseignantId?: string } = {}, maintenant: Date = new Date()) {
  const jour = aujourdHui(maintenant);
  // Un jour férié ou de vacances n'a pas de cours : aucun appel à faire.
  if (await estSansCours(etablissementId, date)) return [];
  const [creneaux, appels] = await Promise.all([
    prisma.creneauEdt.findMany({
      where: { etablissementId, jour: jourDeLaSemaine(date), enseignement: { ...(enseignantId ? { enseignantId } : {}), classe: anneeEnCours(etablissementId) } },
      orderBy: [{ heure: "asc" }, { enseignement: { classe: { nom: "asc" } } }],
      select: DETAIL,
    }),
    prisma.appel.findMany({ where: { etablissementId, date }, select: { id: true, classeId: true, heure: true, matiereId: true, absences: { select: { type: true } } } }),
  ]);
  const minutes = minutesDeTunis(maintenant);
  return creneaux.map((c) => {
    const appel = appels.find((a) => a.classeId === c.enseignement.classe.id && a.heure === c.heure && a.matiereId === c.enseignement.matiere.id) ?? null;
    const etat: EtatAppel = date.getTime() < jour.getTime() ? "ferme" : date.getTime() > jour.getTime() ? "aVenir" : etatDeLAppel(c, minutes);
    const absents = appel?.absences.filter((a) => a.type === "ABSENCE").length ?? 0;
    return { ...c, etat, suivi: suivi(!!appel, etat), absents, retards: (appel?.absences.length ?? 0) - absents };
  });
}

/**
 * Ce que l'enseignant a déjà fait pour ses cours de la semaine qui commence ce
 * lundi : les appels enregistrés et les séances du cahier de textes. Chaque clé
 * dit le jour (1 = lundi), la classe et la matière ; celle d'un appel ajoute l'heure.
 */
export async function suiviDeLaSemaine(etablissementId: string, enseignantId: string, lundi: Date) {
  const semaine = { gte: lundi, lt: new Date(lundi.getTime() + 7 * 86_400_000) };
  const sesCours = { enseignements: { some: { enseignantId } } };
  const [appels, seances] = await Promise.all([
    prisma.appel.findMany({ where: { etablissementId, date: semaine, matiereId: { not: null }, classe: sesCours }, select: { classeId: true, matiereId: true, date: true, heure: true } }),
    prisma.seance.findMany({ where: { etablissementId, date: semaine, classe: sesCours }, select: { classeId: true, matiereId: true, date: true } }),
  ]);
  return {
    appels: new Set(appels.map((a) => `${jourDeLaSemaine(a.date)}-${a.heure}-${a.classeId}-${a.matiereId}`)),
    cahiers: new Set(seances.map((s) => `${jourDeLaSemaine(s.date)}-${s.classeId}-${s.matiereId}`)),
  };
}

/** Un créneau de l'établissement, pour la feuille d'appel de la vie scolaire. */
export function lireCreneau(etablissementId: string, id: string) {
  return prisma.creneauEdt.findFirst({ where: { id, etablissementId, enseignement: { classe: anneeEnCours(etablissementId) } }, select: DETAIL });
}
