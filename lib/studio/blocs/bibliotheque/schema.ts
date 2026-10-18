import { z } from "zod";
import { MOTIF_ID_PAGE } from "@/lib/cours-html/catalogue-regles";

// Page de la bibliothèque officielle (cours HTML de Nadtech, contenu/cours/),
// affichée dans un cadre isolé. La page n'est servie qu'aux établissements à
// qui l'administrateur de la plateforme l'a ouverte.
export const HAUTEURS = [480, 720, 960, 1200] as const;

export const schema = z.object({
  page: z.union([z.literal(""), z.string().regex(MOTIF_ID_PAGE)]),
  /** « auto » : la langue du cours ; sinon la version imposée par l'enseignant. */
  languePage: z.enum(["auto", "fr", "ar"]),
  hauteur: z.number().int().min(320).max(2000),
});
export type PropsBibliotheque = z.infer<typeof schema>;

export const defaut = (): PropsBibliotheque => ({ page: "", languePage: "auto", hauteur: 720 });

export function verifier(p: PropsBibliotheque): string | null {
  return p.page ? null : "page";
}

// Réponse de l'élève sur une page : ce que les outils de la page envoient au
// lecteur (voir lib/cours-html/pont.ts). `groupe`, `groupeDe` et `fichiers`
// sont écrits par le serveur seul (rendu en groupe, dépôt) : une sauvegarde
// de l'élève ne peut pas les changer (voir enregistrerReponses).
const personne = z.object({ id: z.string().min(1).max(64), nom: z.string().max(200) });
export const schemaReponse = z.object({
  /** Cellules de code et réponses rédigées, par identifiant d'exercice. */
  exercices: z.record(z.string().min(1).max(160), z.string().max(20000)).refine((o) => Object.keys(o).length <= 300).optional(),
  /** Avis de fin de page (« J'ai aimé » / « Pas compris »). */
  avis: z.enum(["POSITIF", "NEGATIF"]).optional(),
  /** Parties de la page marquées « pas compris ». */
  difficultes: z.array(z.string().min(1).max(160)).max(100).optional(),
  groupe: z.array(personne).max(3).optional(),
  groupeDe: personne.optional(),
  fichiers: z.array(z.object({ id: z.string(), nom: z.string(), taille: z.number() })).max(10).optional(),
});
export type ReponseBibliotheque = z.infer<typeof schemaReponse>;
export const CHAMPS_SERVEUR = ["groupe", "groupeDe", "fichiers"] as const;

/** Dépôt d'un compte rendu depuis la page : mêmes règles qu'un bloc « Dépôt de fichier ». */
export const DEPOT_PAGE = { consigne: "", formats: ["image", "pdf", "document"], tailleMaxMo: 20, fichiersMax: 3, camera: false, bareme: 0 } as const;

/** Coéquipiers d'un dépôt en groupe (en plus de l'élève qui dépose). */
export const COEQUIPIERS_MAX = 3;
