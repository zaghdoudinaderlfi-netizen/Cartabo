import "server-only";
import { auth } from "@/auth";
import { prisma } from "./prisma";

// Un COLLEGUE ne passe aucun test `role === "PROF"` : les pages et actions
// qu'il peut utiliser passent par ce module, qui restreint tout aux classes
// qui lui sont confiées (Classe.collegues). Un PROF n'est jamais restreint.
export type AccesProf = {
  id: string;
  role: "PROF" | "COLLEGUE";
  // null = toutes les classes (PROF) ; sinon, uniquement ces classes.
  classeIds: string[] | null;
};

export async function accesProfOuCollegue(): Promise<AccesProf | null> {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return null;
  if (user.role === "PROF") return { id: user.id, role: "PROF", classeIds: null };
  if (user.role !== "COLLEGUE") return null;

  const classes = await prisma.classe.findMany({
    where: { collegues: { some: { id: user.id } } },
    select: { id: true },
  });
  return { id: user.id, role: "COLLEGUE", classeIds: classes.map((c) => c.id) };
}

export function peutAccederClasse(acces: AccesProf, classeId: string | null | undefined) {
  if (acces.classeIds === null) return true;
  return !!classeId && acces.classeIds.includes(classeId);
}

// Filtre Prisma `where` pour une relation/colonne `classeId`.
export function filtreClasseIds(acces: AccesProf) {
  return acces.classeIds === null ? {} : { classeId: { in: acces.classeIds } };
}

// Outils prof ouverts aussi au collègue (contenu global : cours, quiz, casier,
// annonces...). Les données rattachées à une classe restent filtrées par
// accesProfOuCollegue(). Créer/supprimer un cours et créer/supprimer une
// classe restent réservés au PROF (test `role === "PROF"` conservé).
export function estProfOuCollegue(role: string | null | undefined): boolean {
  return role === "PROF" || role === "COLLEGUE";
}
