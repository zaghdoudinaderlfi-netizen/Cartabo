import { prisma } from "./prisma";

// Minuscules, sans accents, sans ponctuation : "Éric-Bâtard" → "eric batard".
export function normaliserTexte(texte: string) {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export async function listerMotsBloques() {
  return prisma.motBloque.findMany({ orderBy: { mot: "asc" } });
}

export async function nomContientMotBloque(...champs: string[]) {
  const mots = await prisma.motBloque.findMany({ select: { mot: true } });
  if (mots.length === 0) return false;
  const texte = normaliserTexte(champs.join(" "));
  const compact = texte.replace(/ /g, "");
  return mots.some(({ mot }) => texte.includes(mot) || compact.includes(mot.replace(/ /g, "")));
}
