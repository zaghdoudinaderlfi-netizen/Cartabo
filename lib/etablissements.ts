import "server-only";
import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { Prisma, type TypeEtablissement } from "@prisma/client";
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

// Sans caractères ambigus (0/O, 1/l/I) : le mot de passe est recopié à la main.
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

/** Mot de passe provisoire, à changer à la première connexion. */
export function genererMotDePasseProvisoire(): string {
  const groupe = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${groupe()}-${groupe()}-${groupe()}`;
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
  const hash = await bcrypt.hash(motDePasse, 12);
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
