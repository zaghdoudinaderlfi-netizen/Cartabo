import "server-only";
import { Prisma, type TypeEtablissement } from "@prisma/client";
import { genererMotDePasseProvisoire, hacher } from "./mot-de-passe";
import { prisma } from "./prisma";
import { CYCLES_DU_TYPE, SECTIONS_TUNISIE, niveauxDesCycles } from "./referentiel-tunisie";

// Gestion des établissements par le super-admin. Ce module ne lit aucune
// donnée d'élève : seulement l'identité des établissements, des décomptes et
// les comptes de direction.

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
      utilisateurs: {
        where: { role: "DIRECTION" },
        orderBy: { createdAt: "asc" },
        select: { id: true, nom: true, prenom: true, email: true, statut: true },
      },
      _count: { select: { utilisateurs: true, classes: true } },
    },
  });
}

export type CreationEtablissement =
  | { ok: true; motDePasse: string }
  | { ok: false; erreur: "emailUtilise" };

/**
 * Crée l'établissement, ouvre les niveaux (et les sections) de son type, et
 * crée son premier compte de direction. Le mot de passe provisoire n'est
 * renvoyé qu'ici : seul son hachage est enregistré.
 */
export async function creerEtablissement(donnees: {
  nom: string;
  nomAr: string | null;
  type: TypeEtablissement;
  ville: string;
  direction: { nom: string; prenom: string | null; email: string };
}): Promise<CreationEtablissement> {
  const motDePasse = genererMotDePasseProvisoire();
  const hash = await hacher(motDePasse);
  const cycles = CYCLES_DU_TYPE[donnees.type];

  try {
    await prisma.etablissement.create({
      data: {
        nom: donnees.nom,
        nomAr: donnees.nomAr,
        type: donnees.type,
        ville: donnees.ville,
        niveaux: { create: niveauxDesCycles(cycles) },
        sections: { create: cycles.includes("LYCEE") ? SECTIONS_TUNISIE : [] },
        utilisateurs: {
          create: {
            ...donnees.direction,
            role: "DIRECTION",
            motDePasse: hash,
            doitChangerMdp: true,
          },
        },
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { ok: false, erreur: "emailUtilise" };
    }
    throw e;
  }
  return { ok: true, motDePasse };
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
      estDemo: true,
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
