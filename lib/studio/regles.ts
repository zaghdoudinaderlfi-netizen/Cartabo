// Règles du studio, sans base de données (testées dans tests/studio-regles.test.ts).
import { z } from "zod";
import { schemaContenu } from "./types";

export const TITRE_MAX = 160;
export const COURS_MAX_PAR_ENSEIGNANT = 500;

export type ErreurStudio = "acces" | "formule" | "introuvable" | "formulaire" | "titre" | "contenu" | "trop" | "conflit" | "vide" | "incomplet";

// Ce que le studio envoie à chaque enregistrement automatique.
export const schemaEnregistrement = z.object({
  coursId: z.string().min(1).max(64),
  titre: z.string().trim().min(1).max(TITRE_MAX),
  titreAr: z.string().trim().max(TITRE_MAX).nullable(),
  langue: z.enum(["FR", "AR"]),
  contenu: schemaContenu,
  /** Date de la version que le studio a ouverte : un enregistrement plus ancien qu'un autre onglet est refusé. */
  base: z.string().datetime(),
});
export type Enregistrement = z.infer<typeof schemaEnregistrement>;

export const schemaNouveauCours = z.object({
  matiereId: z.string().min(1).max(64),
  niveauId: z.string().max(64).nullable(),
  titre: z.string().trim().min(1).max(TITRE_MAX),
  langue: z.enum(["FR", "AR"]),
  modele: z.string().max(40).nullable(),
});

/** Titre d'une copie : « (copie) » ajouté, coupé à la longueur permise. */
export function titreDeCopie(titre: string, suffixe: string): string {
  return `${titre} ${suffixe}`.slice(0, TITRE_MAX);
}

/** Identifiant de bloc court et unique dans le cours. */
export function idDeBloc(existants: Set<string>, alea: () => number = Math.random): string {
  for (;;) {
    const id = `b${Math.floor(alea() * 36 ** 6).toString(36).padStart(6, "0")}`;
    if (!existants.has(id)) return id;
  }
}
