import { randomInt } from "node:crypto";
import { Niveau } from "@prisma/client";
import { prisma } from "./prisma";

export { NIVEAU_LABELS } from "./classes-constants";

export class ClasseError extends Error {}

const ANNEE_SCOLAIRE_REGEX = /^(\d{4})-(\d{4})$/;

// Alphabet sans caractères ambigus (0/O, 1/I/L) : le code est projeté au
// tableau et recopié à la main.
const ALPHABET_CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function formaterCodeInscription(brut: string) {
  const propre = brut.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return `${propre.slice(0, 3)}-${propre.slice(3, 6)}-${propre.slice(6, 8)}`;
}

function tirerCode() {
  let brut = "";
  for (let i = 0; i < 8; i++) brut += ALPHABET_CODE[randomInt(ALPHABET_CODE.length)];
  return formaterCodeInscription(brut);
}

// Code long et aléatoire (XXX-XXX-XX), sans logique mémorisable.
async function genererCodeInscription() {
  for (let i = 0; i < 10; i++) {
    const code = tirerCode();
    const existant = await prisma.classe.findUnique({
      where: { codeInscription: code },
      select: { id: true },
    });
    if (!existant) return code;
  }

  throw new ClasseError("Impossible de générer un code de classe unique.");
}

export async function creerClasse({
  nom,
  niveau,
  anneeScolaire,
}: {
  nom: string;
  niveau: Niveau;
  anneeScolaire: string;
}) {
  if (!nom.trim()) {
    throw new ClasseError("Le nom de la classe est obligatoire.");
  }

  if (!ANNEE_SCOLAIRE_REGEX.test(anneeScolaire)) {
    throw new ClasseError(
      "L'année scolaire doit être au format AAAA-AAAA (ex. 2025-2026)."
    );
  }

  const codeInscription = await genererCodeInscription();

  return prisma.classe.create({
    data: {
      nom: nom.trim(),
      niveau,
      anneeScolaire,
      codeInscription,
    },
  });
}

// `estDemo` filtre les classes : true → uniquement la "Classe Démo" (compte
// prof démo, voir prisma/seed-demo.ts), false → toutes les vraies classes,
// jamais la démo. Sans filtre (undefined), aucune classe n'est exclue — ce
// cas ne doit servir que hors contexte d'un vrai/faux compte connecté.
export async function listerClasses({ estDemo }: { estDemo?: boolean } = {}) {
  const classes = await prisma.classe.findMany({
    where: estDemo === undefined ? {} : { estDemo },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { eleves: true } } },
  });

  return classes.map((classe) => ({
    id: classe.id,
    nom: classe.nom,
    niveau: classe.niveau,
    anneeScolaire: classe.anneeScolaire,
    codeInscription: classe.codeInscription,
    codeExpireLe: classe.codeExpireLe,
    inscriptionsOuvertes: classe.inscriptionsOuvertes,
    nombreEleves: classe._count.eleves,
  }));
}

export async function regenererCodeInscription(classeId: string) {
  const code = await genererCodeInscription();
  await prisma.classe.update({
    where: { id: classeId },
    data: { codeInscription: code },
  });
  return code;
}

export async function reglerInscriptionClasse(
  classeId: string,
  data: { codeExpireLe?: Date | null; inscriptionsOuvertes?: boolean }
) {
  await prisma.classe.update({ where: { id: classeId }, data });
}

export function anneeScolaireParDefaut() {
  const maintenant = new Date();
  const annee = maintenant.getFullYear();
  // L'année scolaire commence en septembre (mois index 8).
  const debut = maintenant.getMonth() >= 8 ? annee : annee - 1;
  return `${debut}-${debut + 1}`;
}
