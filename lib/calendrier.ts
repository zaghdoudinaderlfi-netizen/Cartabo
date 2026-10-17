import "server-only";
import { prisma } from "./prisma";
import { feriesAAjouter, feriesTunisie, validerPeriode, type ErreurCalendrier, type JourSansCours, type TypeJourSansCours } from "./calendrier-regles";

// Calendrier scolaire : jours fériés et vacances de l'année en cours.
//  - isolement : chaque fonction reçoit l'établissement de l'appelant ;
//  - écriture : réservée à la direction (vérifié par les actions).
// Tout le monde lit les jours sans cours de son établissement (emplois du temps).

type Resultat = { ok: true; ajoutes?: number } | { ok: false; erreur: ErreurCalendrier };
const echec = (erreur: ErreurCalendrier): Resultat => ({ ok: false, erreur });

function anneeCourante(etablissementId: string) {
  return prisma.anneeScolaire.findFirst({ where: { etablissementId, courante: true }, select: { id: true, libelle: true, dateDebut: true, dateFin: true } });
}

const DETAIL = { id: true, type: true, debut: true, fin: true, libelle: true, cle: true, estime: true } as const;

/** L'année en cours et ses jours sans cours, dans l'ordre. Null sans année courante. */
export async function lireCalendrier(etablissementId: string) {
  const annee = await anneeCourante(etablissementId);
  if (!annee) return null;
  const jours = await prisma.jourSansCours.findMany({ where: { etablissementId, anneeScolaireId: annee.id }, orderBy: [{ debut: "asc" }, { type: "asc" }], select: DETAIL });
  return { annee, jours };
}

/** Jours sans cours qui touchent cette période (pour l'emploi du temps d'une semaine). */
export function joursSansCoursEntre(etablissementId: string, debut: Date, fin: Date): Promise<JourSansCours[]> {
  return prisma.jourSansCours.findMany({ where: { etablissementId, debut: { lte: fin }, fin: { gte: debut } }, orderBy: { debut: "asc" }, select: DETAIL });
}

/** Ajoute des vacances ou un jour férié saisis par la direction, dans l'année en cours. */
export async function ajouterJourSansCours(etablissementId: string, saisie: { type: TypeJourSansCours; debut: Date; fin: Date; libelle: string }): Promise<Resultat> {
  const annee = await anneeCourante(etablissementId);
  if (!annee) return echec("pasDAnnee");
  const erreur = validerPeriode(saisie, annee);
  if (erreur) return echec(erreur);
  await prisma.jourSansCours.create({ data: { etablissementId, anneeScolaireId: annee.id, ...saisie } });
  return { ok: true };
}

export async function supprimerJourSansCours(etablissementId: string, id: string): Promise<Resultat> {
  const { count } = await prisma.jourSansCours.deleteMany({ where: { id, etablissementId } });
  return count ? { ok: true } : echec("introuvable");
}

/** Une date estimée (fête religieuse) confirmée, ou déplacée, par la direction. */
export async function confirmerJourSansCours(etablissementId: string, id: string, debut: Date): Promise<Resultat> {
  const jour = await prisma.jourSansCours.findFirst({ where: { id, etablissementId }, select: { debut: true, fin: true, anneeScolaire: { select: { dateDebut: true, dateFin: true } } } });
  if (!jour) return echec("introuvable");
  const fin = new Date(debut.getTime() + (jour.fin.getTime() - jour.debut.getTime()));
  if (debut < jour.anneeScolaire.dateDebut || fin > jour.anneeScolaire.dateFin) return echec("horsAnnee");
  await prisma.jourSansCours.update({ where: { id }, data: { debut, fin, estime: false } });
  return { ok: true };
}

/**
 * Charge les jours fériés de Tunisie de l'année en cours : ceux qui n'y sont
 * pas déjà (même code, même premier jour) sont ajoutés. À relancer sans risque.
 */
export async function chargerFeries(etablissementId: string, libelleDe: (cle: string) => string): Promise<Resultat> {
  const annee = await anneeCourante(etablissementId);
  if (!annee) return echec("pasDAnnee");
  const existants = await prisma.jourSansCours.findMany({ where: { etablissementId, anneeScolaireId: annee.id }, select: { cle: true, debut: true } });
  const nouveaux = feriesAAjouter(feriesTunisie(annee.dateDebut, annee.dateFin), existants);
  await prisma.jourSansCours.createMany({
    data: nouveaux.map((f) => ({ etablissementId, anneeScolaireId: annee.id, type: "FERIE" as const, debut: f.debut, fin: f.fin, cle: f.cle, libelle: libelleDe(f.cle), estime: f.estime })),
  });
  return { ok: true, ajoutes: nouveaux.length };
}
