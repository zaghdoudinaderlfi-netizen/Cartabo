// Classe virtuelle, phase 3 : messages échangés dans la salle quand le prof
// projette un cours du studio, et calcul des résultats d'une question. Règles
// pures (sans base ni réseau), testées par tests/direct-projection.test.ts.

import { z } from "zod";
import { corriger } from "./studio/blocs/registre";
import type { BlocCours, ContenuCours } from "./studio/types";

/** Sujet des messages de la salle réservés à la projection. */
export const SUJET_PROJECTION = "cartabo-projection";
/** Au-delà, un message est ignoré (un cours entier tient largement dessous). */
export const TAILLE_MAX_MESSAGE = 2_000_000;

const bloc = z.object({ id: z.string().max(64), type: z.string().max(40), version: z.number(), props: z.record(z.string(), z.unknown()) });

/** Du prof vers les élèves. */
export const messageDuProf = z.discriminatedUnion("t", [
  // Le cours projeté (version élèves, sans réponses) et les adresses de ses images.
  z.object({ t: z.literal("cours"), titre: z.string().max(300), contenu: z.array(bloc).max(400), medias: z.record(z.string(), z.string().max(2000)) }),
  // Le bloc montré, et la question ouverte (ou fermée) sur ce bloc.
  z.object({ t: z.literal("etat"), bloc: z.number().int().min(0).max(399), question: z.object({ blocId: z.string().max(64), ouverte: z.boolean() }).nullable() }),
  // La correction d'un bloc, montrée à la classe après la question.
  z.object({ t: z.literal("corrige"), bloc }),
  z.object({ t: z.literal("fin") }),
]);
export type MessageDuProf = z.infer<typeof messageDuProf>;

/** D'un élève vers le prof seulement : sa réponse à la question ouverte. */
export const messageDeLEleve = z.object({ t: z.literal("reponse"), blocId: z.string().max(64), reponse: z.unknown() });
export type MessageDeLEleve = z.infer<typeof messageDeLEleve>;

/** Lit un message reçu ; null s'il est trop long, mal formé ou d'un autre type. */
export function lireMessage<T>(schema: z.ZodType<T>, texte: string): T | null {
  if (texte.length > TAILLE_MAX_MESSAGE) return null;
  try {
    const lecture = schema.safeParse(JSON.parse(texte));
    return lecture.success ? lecture.data : null;
  } catch {
    return null;
  }
}

/** Les blocs qui se lancent en question en direct. */
export const estQuestionEnDirect = (b?: BlocCours) => b?.type === "qcm" || b?.type === "vrai-faux";

export type Resultats = {
  /** Élèves qui ont répondu. */
  recues: number;
  /** Réponses justes (correction automatique du studio). */
  justes: number;
  /** Une barre par choix : son texte, s'il est juste, combien l'ont choisi. */
  choix: { id: string; texte: string; correct: boolean; n: number }[];
};

/**
 * Résultats d'une question, d'après la version COMPLÈTE du bloc (chez le prof)
 * et la dernière réponse de chaque élève. Une réponse mal formée ne compte pas.
 */
export function resultatsQuestion(b: BlocCours, reponses: Record<string, unknown>): Resultats {
  const valides = Object.values(reponses).filter((r) => corriger(b, r) !== null);
  const justes = valides.filter((r) => corriger(b, r)?.points === 1).length;
  if (b.type === "qcm") {
    const choix = (b.props.choix as { id: string; texte: string; correct: boolean }[]) ?? [];
    return { recues: valides.length, justes, choix: choix.map((c) => ({ ...c, n: valides.filter((r) => (r as { choisis: string[] }).choisis.includes(c.id)).length })) };
  }
  if (b.type === "vrai-faux") {
    const vrai = b.props.vrai === true;
    const compte = (v: boolean) => valides.filter((r) => (r as { valeur: boolean | null }).valeur === v).length;
    return { recues: valides.length, justes, choix: [{ id: "vrai", texte: "vrai", correct: vrai, n: compte(true) }, { id: "faux", texte: "faux", correct: !vrai, n: compte(false) }] };
  }
  return { recues: valides.length, justes, choix: [] };
}

/** Le bloc d'indice donné, borné au contenu. */
export const blocA = (contenu: ContenuCours, indice: number) => contenu[Math.min(Math.max(0, indice), contenu.length - 1)];
