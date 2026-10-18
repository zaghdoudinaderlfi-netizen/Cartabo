// Types et validation (Zod) des données du studio de création de cours :
// contenu d'un cours (liste de blocs), réglages d'un devoir, préférences de
// lecture de l'élève, outils activés par l'établissement. Module pur, sans
// base de données : testé dans tests/studio-types.test.ts.
import { z } from "zod";

export type { Cours, VersionCours, DevoirCours, CopieEleve, FichierCopie, StatutCours, StatutCopie } from "@prisma/client";

/** Nombre maximal de blocs dans un cours. */
export const BLOCS_MAX = 400;

// Un bloc : identifiant stable, type (nom du dossier dans lib/studio/blocs/), version de son
// format, réglages propres au type (validés ensuite par le schéma du bloc, phase 2).
export const schemaBloc = z.object({
  id: z.string().min(1).max(64).regex(/^[\w-]+$/),
  type: z.string().min(1).max(40).regex(/^[a-z][a-z0-9-]*$/),
  version: z.number().int().min(1).max(1000),
  props: z.record(z.string(), z.unknown()),
});
export type BlocCours = z.infer<typeof schemaBloc>;

export const schemaContenu = z
  .array(schemaBloc)
  .max(BLOCS_MAX)
  .refine((blocs) => new Set(blocs.map((b) => b.id)).size === blocs.length, { message: "identifiants de blocs en double" });
export type ContenuCours = z.infer<typeof schemaContenu>;

/** Contenu lu en base : valide, ou une liste vide (jamais d'exception à l'affichage). */
export function lireContenu(valeur: unknown): ContenuCours {
  const lecture = schemaContenu.safeParse(valeur);
  return lecture.success ? lecture.data : [];
}

// Réglages d'un devoir donné à une classe. Les valeurs par défaut gardent
// lisibles les réglages enregistrés avant l'ajout d'un champ.
export const MODES_DEVOIR = ["devoir", "lecture"] as const;
export const CORRECTIONS = ["apres_correction", "apres_rendu", "jamais"] as const;
export const schemaReglagesDevoir = z.object({
  /** « devoir » : travail à faire et à rendre ; « lecture » : cours à consulter, sans rendu. */
  mode: z.enum(MODES_DEVOIR).default("devoir"),
  /** Quand l'élève voit les bonnes réponses : quand l'enseignant lui rend sa copie, dès qu'il a rendu, ou jamais. */
  correction: z.enum(CORRECTIONS).default("apres_correction"),
  /** Nombre de rendus permis ; absent : un seul. */
  tentatives: z.number().int().min(1).max(10).optional(),
  /** Devoir minuté : durée en minutes (multipliée par 1,33 pour un élève en tiers-temps). */
  dureeMinutes: z.number().int().min(1).max(600).optional(),
  /** Page de la bibliothèque : corrigé montré à toute la classe (bouton de l'enseignant, page « Rendus »). */
  corrigeVisible: z.boolean().optional(),
  /** Page de la bibliothèque : copier-coller permis aux élèves (bloqué par défaut). */
  collageAutorise: z.boolean().optional(),
  /** Page de la bibliothèque : dépôt en groupe (coéquipiers de la classe). */
  groupe: z.boolean().optional(),
});
export type ReglagesDevoir = z.infer<typeof schemaReglagesDevoir>;

/** Réglages lus en base : valides, ou les valeurs par défaut. */
export function lireReglagesDevoir(valeur: unknown): ReglagesDevoir {
  const lecture = schemaReglagesDevoir.safeParse(valeur ?? {});
  return lecture.success ? lecture.data : schemaReglagesDevoir.parse({});
}

// « naskh » : Noto Naskh Arabic, pour un cours en arabe (Luciole et OpenDyslexic n'ont pas l'arabe).
export const POLICES_LECTURE = ["standard", "luciole", "opendyslexic", "atkinson", "naskh"] as const;

// Réglages de lecture choisis par l'élève (barre d'aménagements, phase 4).
export const schemaPreferencesLecture = z.object({
  /** 0 à 3 : quatre tailles de texte. */
  taille: z.number().int().min(0).max(3).default(0),
  police: z.enum(POLICES_LECTURE).default("standard"),
  interligne: z.boolean().default(false),
  espacement: z.boolean().default(false),
  contraste: z.boolean().default(false),
  regle: z.boolean().default(false),
  /** Consignes découpées : un bloc à la fois. */
  pasAPas: z.boolean().default(false),
  /** Barre d'aménagements dépliée. */
  // Repliée par défaut : sur téléphone, ouverte, elle couvrirait le cours.
  barreOuverte: z.boolean().default(false),
});
export type PreferencesLecture = z.infer<typeof schemaPreferencesLecture>;

/** Préférences lues en base : valides, ou les valeurs par défaut. */
export function lirePreferencesLecture(valeur: unknown): PreferencesLecture {
  const lecture = schemaPreferencesLecture.safeParse(valeur ?? {});
  return lecture.success ? lecture.data : schemaPreferencesLecture.parse({});
}

// Outils du studio activés (true) ou désactivés (false) par la direction ; un outil absent suit son réglage par défaut.
export const schemaOutilsStudio = z.record(z.string().regex(/^[a-z][a-z0-9-]*$/), z.boolean());
export type OutilsStudio = z.infer<typeof schemaOutilsStudio>;

/** Un outil est-il proposé dans cet établissement ? */
export function outilActif(outils: unknown, nom: string, parDefaut: boolean): boolean {
  const lecture = schemaOutilsStudio.safeParse(outils);
  const choix = lecture.success ? lecture.data[nom] : undefined;
  return choix ?? parDefaut;
}
