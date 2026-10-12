// Console de la plateforme : lecture des formulaires et codes du journal.
// Module pur, testé dans tests/plateforme-regles.test.ts.
import { estFormule, estStatutAbonnement, type Formule, type StatutAbonnement } from "./abonnement-regles";
import { nettoyerEmail } from "./comptes-regles";
import { LONGUEUR_MAX_MESSAGE } from "./demandes-regles";
import { nettoyerNom, parserDate, validerAnnee } from "./structure-regles";

// Codes d'erreur traduits par les actions (messages « plateforme.erreurs »).
export type ErreurPlateforme =
  | "acces"
  | "formulaire"
  | "introuvable"
  | "nomObligatoire"
  | "nomTropLong"
  | "typeInvalide"
  | "langueInvalide"
  | "formuleInvalide"
  | "statutInvalide"
  | "dateInvalide"
  | "anneeInvalide"
  | "nbElevesInvalide"
  | "emailInvalide"
  | "emailUtilise"
  | "demo"
  | "finPassee"
  | "notesTropLongues"
  | "logoTaille"
  | "logoFormat"
  | "logoIndisponible"
  | "logoEchec"
  | "adresseInvalide"
  | "adresseReservee"
  | "adresseUtilisee";

// Actions inscrites au journal (messages « plateforme.journal.actions »).
export const ACTIONS_JOURNAL = [
  "ETABLISSEMENT_CREE",
  "ETABLISSEMENT_MODIFIE",
  "ABONNEMENT_MODIFIE",
  "ETABLISSEMENT_SUSPENDU",
  "ETABLISSEMENT_REACTIVE",
  "DIRECTION_AJOUTEE",
  "DIRECTION_MDP_REINITIALISE",
  "DIRECTION_SUSPENDUE",
  "DIRECTION_REACTIVEE",
  "DEMANDE_MISE_A_JOUR",
] as const;
export type ActionJournal = (typeof ACTIONS_JOURNAL)[number];

export const TYPES_ETABLISSEMENT = ["ECOLE", "COLLEGE", "LYCEE", "GROUPE_SCOLAIRE"] as const;
export type TypeEtablissement = (typeof TYPES_ETABLISSEMENT)[number];

type Champs = Record<string, unknown>;
type Refus = { ok: false; erreur: ErreurPlateforme };
const refus = (erreur: ErreurPlateforme): Refus => ({ ok: false, erreur });
const vide = (valeur: unknown) => typeof valeur !== "string" || valeur.trim() === "";

function nomFacultatif(valeur: unknown): { nom: string | null } | Refus {
  if (vide(valeur)) return { nom: null };
  const n = nettoyerNom(valeur);
  return "erreur" in n ? refus("nomTropLong") : { nom: n.nom };
}

export const NB_ELEVES_PREVU_MAX = 20000;

export type IdentiteEtablissement = { nom: string; nomAr: string | null; ville: string; pays: string; langueDefaut: "FR" | "AR" };

/** Fiche d'un établissement : nom, ville et pays obligatoires. */
export function lireIdentite(champs: Champs): ({ ok: true } & IdentiteEtablissement) | Refus {
  const nom = nettoyerNom(champs.nom);
  if ("erreur" in nom) return refus(nom.erreur === "nomTropLong" ? "nomTropLong" : "nomObligatoire");
  const ville = nettoyerNom(champs.ville);
  if ("erreur" in ville) return refus(ville.erreur === "nomTropLong" ? "nomTropLong" : "nomObligatoire");
  const pays = nettoyerNom(vide(champs.pays) ? "Tunisie" : champs.pays);
  if ("erreur" in pays) return refus("nomTropLong");
  const nomAr = nomFacultatif(champs.nomAr);
  if ("ok" in nomAr) return nomAr;
  if (champs.langueDefaut !== "FR" && champs.langueDefaut !== "AR") return refus("langueInvalide");
  return { ok: true, nom: nom.nom, nomAr: nomAr.nom, ville: ville.nom, pays: pays.nom, langueDefaut: champs.langueDefaut };
}

export type ReglageAbonnement = { formule: Formule; abonnementStatut: StatutAbonnement; abonnementFinLe: Date | null; nbElevesPrevu: number | null };

/** Formule, statut, date de fin (facultative) et nombre d'élèves prévu (facultatif). */
export function lireAbonnement(champs: Champs): ({ ok: true } & ReglageAbonnement) | Refus {
  if (!estFormule(champs.formule)) return refus("formuleInvalide");
  if (!estStatutAbonnement(champs.abonnementStatut)) return refus("statutInvalide");

  let abonnementFinLe: Date | null = null;
  if (!vide(champs.abonnementFinLe)) {
    abonnementFinLe = parserDate(champs.abonnementFinLe);
    if (!abonnementFinLe) return refus("dateInvalide");
  }
  let nbElevesPrevu: number | null = null;
  if (!vide(champs.nbElevesPrevu)) {
    const brut = String(champs.nbElevesPrevu).trim();
    if (!/^\d{1,5}$/.test(brut) || Number(brut) < 1 || Number(brut) > NB_ELEVES_PREVU_MAX) return refus("nbElevesInvalide");
    nbElevesPrevu = Number(brut);
  }
  return { ok: true, formule: champs.formule, abonnementStatut: champs.abonnementStatut, abonnementFinLe, nbElevesPrevu };
}

export type NouvelEtablissement = IdentiteEtablissement &
  ReglageAbonnement & {
    type: TypeEtablissement;
    annee: { dateDebut: Date; dateFin: Date } | null;
    direction: { nom: string; prenom: string | null; email: string };
  };

/** Assistant de création : fiche, abonnement, première année scolaire et premier compte de direction. */
export function lireNouvelEtablissement(champs: Champs): { ok: true; etablissement: NouvelEtablissement } | Refus {
  const identite = lireIdentite(champs);
  if (!identite.ok) return identite;
  const abonnement = lireAbonnement(champs);
  if (!abonnement.ok) return abonnement;
  if (typeof champs.type !== "string" || !(TYPES_ETABLISSEMENT as readonly string[]).includes(champs.type)) return refus("typeInvalide");

  // Année scolaire : les deux dates, ou aucune (la direction la créera).
  let annee: NouvelEtablissement["annee"] = null;
  if (!vide(champs.anneeDebut) || !vide(champs.anneeFin)) {
    const dateDebut = parserDate(champs.anneeDebut);
    const dateFin = parserDate(champs.anneeFin);
    if (!dateDebut || !dateFin || validerAnnee(dateDebut, dateFin)) return refus("anneeInvalide");
    annee = { dateDebut, dateFin };
  }

  const nomDirection = nettoyerNom(champs.nomDirection);
  if ("erreur" in nomDirection) return refus(nomDirection.erreur === "nomTropLong" ? "nomTropLong" : "nomObligatoire");
  const prenomDirection = nomFacultatif(champs.prenomDirection);
  if ("ok" in prenomDirection) return prenomDirection;
  const email = nettoyerEmail(champs.email);
  if (!email) return refus("emailInvalide");

  const { ok: _i, ...fiche } = identite;
  const { ok: _a, ...reglage } = abonnement;
  void _i;
  void _a;
  return {
    ok: true,
    etablissement: {
      ...fiche,
      ...reglage,
      type: champs.type as TypeEtablissement,
      annee,
      direction: { nom: nomDirection.nom, prenom: prenomDirection.nom, email },
    },
  };
}

/** Notes internes d'une demande : texte libre, vide accepté. */
export function lireNotes(valeur: unknown): { ok: true; notes: string | null } | Refus {
  if (valeur === null || valeur === undefined) return { ok: true, notes: null };
  if (typeof valeur !== "string") return refus("formulaire");
  const notes = valeur.trim();
  if (notes.length > LONGUEUR_MAX_MESSAGE) return refus("notesTropLongues");
  return { ok: true, notes: notes || null };
}

// ───────────────────────────────────────────────
//  Statistiques par établissement
// ───────────────────────────────────────────────

/** Fenêtres des statistiques : « connectés récemment » et « activité récente ». */
export const JOURS_CONNEXION_RECENTE = 7;
export const JOURS_ACTIVITE = 30;

/** Part entière (0 à 100) de `partie` dans `total` ; 0 quand il n'y a personne. */
export function pourcentage(partie: number, total: number): number {
  if (total <= 0 || partie <= 0) return 0;
  return Math.min(100, Math.round((partie / total) * 100));
}

/** Range un comptage « par établissement » en table de consultation. */
export function parEtablissement<T extends { etablissementId: string | null }>(lignes: readonly T[], valeur: (ligne: T) => number): Map<string, number> {
  const table = new Map<string, number>();
  for (const ligne of lignes) {
    if (ligne.etablissementId) table.set(ligne.etablissementId, (table.get(ligne.etablissementId) ?? 0) + valeur(ligne));
  }
  return table;
}
