import "server-only";
import { Prisma, type Formule, type Langue, type StatutAbonnement, type TypeEtablissement } from "@prisma/client";
import { genererMotDePasseProvisoire, hacher } from "./mot-de-passe";
import { prisma } from "./prisma";
import { CYCLES_DU_TYPE, SECTIONS_TUNISIE, niveauxDesCycles } from "./referentiel-tunisie";
import { libelleAnnee, trimestresParDefaut } from "./structure-regles";

// Établissements vus par l'administrateur de la plateforme. Ce module ne lit
// aucune donnée d'élève : seulement l'identité des établissements, leur
// abonnement, des décomptes et les comptes de direction.
//
// Fonctions de bas niveau, sans contrôle d'accès : la console passe par
// lib/plateforme.ts, qui vérifie l'appelant et tient le journal.

export const TYPES_ETABLISSEMENT: TypeEtablissement[] = ["ECOLE", "COLLEGE", "LYCEE", "GROUPE_SCOLAIRE"];

export function estTypeEtablissement(valeur: unknown): valeur is TypeEtablissement {
  return typeof valeur === "string" && (TYPES_ETABLISSEMENT as string[]).includes(valeur);
}

export function listerEtablissements() {
  return prisma.etablissement.findMany({
    orderBy: { nom: "asc" },
    select: {
      id: true,
      nom: true,
      nomAr: true,
      type: true,
      ville: true,
      estDemo: true,
      createdAt: true,
      formule: true,
      abonnementStatut: true,
      abonnementFinLe: true,
      nbElevesPrevu: true,
      utilisateurs: {
        where: { role: "DIRECTION" },
        orderBy: { createdAt: "asc" },
        select: { id: true, nom: true, prenom: true, email: true, statut: true },
      },
      _count: { select: { classes: true, utilisateurs: { where: { role: "ELEVE", statut: "ACTIF" } } } },
    },
  });
}

export type CreationEtablissement =
  | { ok: true; id: string; motDePasse: string }
  | { ok: false; erreur: "emailUtilise" };

/**
 * Crée l'établissement, ouvre les niveaux (et les sections) de son type, sa
 * première année scolaire si ses dates sont données, et son premier compte de
 * direction. Le mot de passe provisoire n'est renvoyé qu'ici : seul son
 * hachage est enregistré.
 */
export async function creerEtablissement(donnees: {
  nom: string;
  nomAr: string | null;
  type: TypeEtablissement;
  ville: string;
  pays?: string;
  langueDefaut?: Langue;
  formule?: Formule;
  abonnementStatut?: StatutAbonnement;
  abonnementFinLe?: Date | null;
  nbElevesPrevu?: number | null;
  /** Première année scolaire, créée courante avec trois trimestres. */
  annee?: { dateDebut: Date; dateFin: Date } | null;
  direction: { nom: string; prenom: string | null; email: string };
}): Promise<CreationEtablissement> {
  const motDePasse = genererMotDePasseProvisoire();
  const hash = await hacher(motDePasse);
  const cycles = CYCLES_DU_TYPE[donnees.type];
  const { annee, direction, ...identite } = donnees;

  try {
    const { id } = await prisma.etablissement.create({
      select: { id: true },
      data: {
        ...identite,
        niveaux: { create: niveauxDesCycles(cycles) },
        sections: { create: cycles.includes("LYCEE") ? SECTIONS_TUNISIE : [] },
        anneesScolaires: annee
          ? {
              create: {
                libelle: libelleAnnee(annee.dateDebut, annee.dateFin),
                dateDebut: annee.dateDebut,
                dateFin: annee.dateFin,
                courante: true,
                periodes: { create: trimestresParDefaut(annee.dateDebut, annee.dateFin) },
              },
            }
          : undefined,
        utilisateurs: {
          create: {
            ...direction,
            role: "DIRECTION",
            langue: donnees.langueDefaut ?? "FR",
            motDePasse: hash,
            doitChangerMdp: true,
          },
        },
      },
    });
    return { ok: true, id, motDePasse };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, erreur: "emailUtilise" };
    }
    throw e;
  }
}

// ─── Comptes de direction d'un établissement ───

export function lireEtablissementAdmin(id: string) {
  return prisma.etablissement.findUnique({
    where: { id },
    select: {
      id: true,
      nom: true,
      nomAr: true,
      type: true,
      ville: true,
      pays: true,
      logoUrl: true,
      adresse: true,
      langueDefaut: true,
      formule: true,
      abonnementStatut: true,
      abonnementFinLe: true,
      nbElevesPrevu: true,
      estDemo: true,
      createdAt: true,
      utilisateurs: {
        where: { role: "DIRECTION" },
        orderBy: { createdAt: "asc" },
        select: { id: true, nom: true, prenom: true, email: true, identifiant: true, statut: true, derniereConnexionLe: true },
      },
    },
  });
}

/**
 * Vrai si le compte est un compte de DIRECTION de cet établissement : le
 * super-admin n'agit sur aucun autre compte (enseignants, élèves, parents).
 */
export async function estDirectionDe(etablissementId: string, userId: string): Promise<boolean> {
  const compte = await prisma.user.findFirst({
    where: { id: userId, etablissementId, role: "DIRECTION" },
    select: { id: true },
  });
  return !!compte;
}
