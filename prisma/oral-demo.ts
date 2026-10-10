// Suivi de l'oral de DÉMONSTRATION : une grille fictive et les notes de la
// première classe, pour que l'entrée « Oral » montre quelque chose aux
// visiteurs. Utilisé par prisma/seed-demo.ts.
import type { PrismaClient } from "@prisma/client";
import { noteDeLaGrille, type Critere } from "../lib/oral-regles";

export const GRILLE_DEMO = {
  matiere: "MATHS",
  titre: "Exposé : un nombre relatif dans la vie de tous les jours",
  consigne: "Trois minutes devant la classe : un exemple (température, altitude, compte…), un schéma au tableau, une question à poser aux camarades.",
  criteres: [
    { id: "contenu", nom: "Justesse du contenu mathématique", poids: 3 },
    { id: "clarte", nom: "Clarté de l'explication", poids: 2 },
    { id: "voix", nom: "Voix et regard vers la classe", poids: 2 },
    { id: "temps", nom: "Respect du temps", poids: 1 },
  ] satisfies Critere[],
  /** Niveaux (0 à 4) de chaque élève, dans l'ordre des critères ; le dernier reste en brouillon. */
  eleves: [
    { niveaux: [3, 4, 3, 4], commentaire: "Un exemple bien choisi et un schéma clair. Regardez davantage la classe quand vous parlez." },
    { niveaux: [4, 3, 2, 3], commentaire: "Contenu très juste. Parlez plus fort, on vous entend mal au fond." },
    { niveaux: [2, 2, 3, 4], commentaire: "Bonne présence. Revoyez la règle des signes avant le prochain oral." },
    { niveaux: [4, 4, 4, 3], commentaire: "Excellent exposé, la question posée à la classe était très bonne." },
    { niveaux: [3, 2], commentaire: "", brouillon: true },
  ],
};

/** Crée la grille de démonstration et les oraux des élèves de la première classe. Rend le nombre d'oraux créés. */
export async function creerOralDemo(prisma: PrismaClient, cible: { etablissementId: string; enseignantId: string; matiereId: (code: string) => string | undefined; classeId: string; eleves: string[] }): Promise<number> {
  const matiereId = cible.matiereId(GRILLE_DEMO.matiere);
  if (!matiereId) return 0;
  const { criteres } = GRILLE_DEMO;
  const grille = await prisma.grilleOral.create({
    data: { etablissementId: cible.etablissementId, enseignantId: cible.enseignantId, matiereId, titre: GRILLE_DEMO.titre, consigne: GRILLE_DEMO.consigne, criteres, classes: { create: [{ classeId: cible.classeId }] } },
    select: { id: true },
  });
  const oraux = cible.eleves.slice(0, GRILLE_DEMO.eleves.length).map((eleveId, rang) => {
    const { niveaux: rangs, commentaire, brouillon } = { brouillon: false, ...GRILLE_DEMO.eleves[rang] };
    const niveaux = Object.fromEntries(rangs.map((n, i) => [criteres[i].id, n]));
    return { etablissementId: cible.etablissementId, grilleId: grille.id, eleveId, niveaux, commentaire, note: brouillon ? null : noteDeLaGrille(criteres, niveaux), publieeLe: brouillon ? null : new Date() };
  });
  await prisma.evaluationOrale.createMany({ data: oraux });
  return oraux.length;
}
