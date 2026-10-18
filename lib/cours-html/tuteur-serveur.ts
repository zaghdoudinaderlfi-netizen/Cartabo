import "server-only";
import { prisma } from "@/lib/prisma";
import { compteurActuel, limiterFrequence } from "@/lib/limite-acces";
import { estPageOutillee } from "@/lib/studio/blocs/pages";
import { lireContenu } from "@/lib/studio/types";
import { demanderIndice, TAILLES_MAX, TuteurIndisponible } from "./tuteur";

// Tuteur IA côté serveur : seulement pour un élève, sur un devoir de SA classe
// (page outillée, ou assistant du lecteur pour les autres blocs), dans la limite de questions du jour (comme Nadtech).

export const LIMITE_QUOTIDIENNE = 8;
// Le compte de démonstration est partagé par tous ses visiteurs : plafond commun plus haut.
export const LIMITE_QUOTIDIENNE_DEMO = 30;
const UN_JOUR_MS = 24 * 60 * 60 * 1000;

const cle = (eleveId: string) => `tuteur-ia:${eleveId}:${new Date().toISOString().slice(0, 10)}`;

export async function questionsRestantes(eleveId: string, demo: boolean): Promise<number> {
  return Math.max(0, (demo ? LIMITE_QUOTIDIENNE_DEMO : LIMITE_QUOTIDIENNE) - (await compteurActuel(cle(eleveId))));
}

/** Contenu d'un devoir ouvert de la classe de l'élève, ou null. */
async function contenuDuDevoirDeLEleve(etablissementId: string, eleveId: string, devoirId: string) {
  const eleve = await prisma.user.findFirst({ where: { id: eleveId, etablissementId, role: "ELEVE" }, select: { classeId: true } });
  if (!eleve?.classeId) return null;
  const devoir = await prisma.devoirCours.findFirst({ where: { id: devoirId, etablissementId, classeId: eleve.classeId, ouvertLe: { lte: new Date() } }, select: { version: { select: { contenu: true } } } });
  return devoir ? lireContenu(devoir.version.contenu) : null;
}

/** La page de ce bloc est-elle affichée par un devoir ouvert de la classe de l'élève ? */
export async function pageDuDevoirDeLEleve(etablissementId: string, eleveId: string, devoirId: string, blocId: string): Promise<boolean> {
  const contenu = await contenuDuDevoirDeLEleve(etablissementId, eleveId, devoirId);
  return !!contenu?.some((b) => b.id === blocId && estPageOutillee(b));
}

/** Ce bloc fait-il partie d'un devoir ouvert de la classe de l'élève ? (assistant du lecteur) */
export async function blocDuDevoirDeLEleve(etablissementId: string, eleveId: string, devoirId: string, blocId: string | null): Promise<boolean> {
  const contenu = await contenuDuDevoirDeLEleve(etablissementId, eleveId, devoirId);
  return !!contenu && (blocId === null || contenu.some((b) => b.id === blocId));
}

export type ReponseTuteur = { status: number; corps: { reponse?: string; restantes?: number; erreur?: "limite" | "indisponible" | "vide" | "longue" } };

export async function indiceDuTuteur(p: { eleveId: string; demo: boolean; question: string; enonce: string; code: string; langue: "fr" | "ar" }): Promise<ReponseTuteur> {
  const question = p.question.trim();
  if (!question) return { status: 400, corps: { erreur: "vide" } };
  if (question.length > TAILLES_MAX.question) return { status: 400, corps: { erreur: "longue" } };
  const limite = p.demo ? LIMITE_QUOTIDIENNE_DEMO : LIMITE_QUOTIDIENNE;
  const permis = await limiterFrequence(cle(p.eleveId), limite, UN_JOUR_MS);
  const restantes = await questionsRestantes(p.eleveId, p.demo);
  if (!permis) return { status: 429, corps: { erreur: "limite", restantes: 0 } };
  try {
    return { status: 200, corps: { reponse: await demanderIndice({ question, enonce: p.enonce, code: p.code, langue: p.langue }), restantes } };
  } catch (e) {
    if (!(e instanceof TuteurIndisponible)) console.error("[tuteur] erreur inattendue :", e instanceof Error ? e.message : e);
    return { status: 503, corps: { erreur: "indisponible", restantes } };
  }
}
