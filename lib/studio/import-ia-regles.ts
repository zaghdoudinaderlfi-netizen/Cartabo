// Conversion d'un cours (PDF, Word, photo) en blocs du studio par Claude :
// forme de la réponse demandée au modèle et passage en blocs, sans base ni
// réseau. Testé dans tests/studio-import-ia.test.ts.
//
// Le modèle répond dans un format simple et plat (pas le format interne des
// blocs) ; chaque bloc est ensuite construit ici puis validé par le registre :
// un bloc mal formé est écarté, il ne fait jamais échouer tout le cours.
import { z } from "zod";
import { validerContenu } from "./blocs/registre";
import type { NoeudTexte } from "./blocs/texte/schema";
import { idDeBloc, TITRE_MAX } from "./regles";
import type { BlocCours, ContenuCours } from "./types";

/** Fichiers acceptés pour la conversion (Word : son texte est extrait dans le navigateur, envoyé en .txt). */
export const FORMATS_IMPORT = { pdf: "application/pdf", txt: "text/plain", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
export type FormatImport = keyof typeof FORMATS_IMPORT;
export const TAILLE_MAX_IMPORT = 15 * 1024 * 1024;
/** Texte extrait d'un Word, au plus. */
export const TEXTE_MAX_IMPORT = 200_000;
/** Conversions par enseignant et par jour (le coût de l'IA reste maîtrisé). */
export const IMPORTS_PAR_JOUR = 10;

export const TYPES_IA = ["titre", "texte", "encadre", "qcm", "trous", "reponse_libre", "separateur"] as const;

// Réponse du modèle (validée à la lecture).
const blocIa = z.object({
  type: z.enum(TYPES_IA),
  niveau: z.number(),
  sorte: z.enum(["definition", "retenir", "methode", "attention", "aucune"]),
  titre: z.string(),
  paragraphes: z.array(z.string()),
  question: z.string(),
  choix: z.array(z.object({ texte: z.string(), correct: z.boolean() })),
  explication: z.string(),
  texte_a_trous: z.string(),
  format: z.enum(["courte", "longue"]),
});
export const schemaSortieIa = z.object({ titre: z.string(), blocs: z.array(blocIa) });
export type SortieIa = z.infer<typeof schemaSortieIa>;
export type BlocIa = z.infer<typeof blocIa>;

/** Le même format en JSON Schema, pour les sorties structurées de l'API (tous les champs requis, rien d'autre). */
export const JSON_SCHEMA_SORTIE = {
  type: "object",
  additionalProperties: false,
  required: ["titre", "blocs"],
  properties: {
    titre: { type: "string", description: "Titre du cours." },
    blocs: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "niveau", "sorte", "titre", "paragraphes", "question", "choix", "explication", "texte_a_trous", "format"],
        properties: {
          type: { type: "string", enum: [...TYPES_IA] },
          niveau: { type: "integer", description: "titre : 1, 2 ou 3. Sinon 0." },
          sorte: { type: "string", enum: ["definition", "retenir", "methode", "attention", "aucune"], description: "encadre : sa sorte. Sinon « aucune »." },
          titre: { type: "string", description: "titre : le texte du titre. encadre : titre facultatif. Sinon vide." },
          paragraphes: { type: "array", items: { type: "string" }, description: "texte et encadre : un élément par paragraphe ; une ligne commençant par « - » est un élément de liste. Sinon vide." },
          question: { type: "string", description: "qcm : la question. reponse_libre : la consigne. Sinon vide." },
          choix: { type: "array", items: { type: "object", additionalProperties: false, required: ["texte", "correct"], properties: { texte: { type: "string" }, correct: { type: "boolean" } } }, description: "qcm : 2 à 8 réponses, au moins une juste. Sinon vide." },
          explication: { type: "string", description: "qcm : explication montrée après la réponse. Sinon vide." },
          texte_a_trous: { type: "string", description: "trous : le texte, chaque mot à trouver entre astérisques, variantes séparées par | (ex. « La capitale est *Tunis|تونس*. »). Sinon vide." },
          format: { type: "string", enum: ["courte", "longue"], description: "reponse_libre : longueur attendue. Sinon « longue »." },
        },
      },
    },
  },
} as const;

export function consignesIa(langue: "FR" | "AR"): string {
  return [
    "Tu convertis le cours d'un enseignant (lycée ou collège en Tunisie) en cours interactif pour la plateforme Cartabo.",
    "Le cours est découpé en blocs, dans l'ordre du document. Blocs possibles :",
    "- titre (niveau 1, 2 ou 3) ; texte (paragraphes, listes) ; separateur ;",
    "- encadre : definition (une définition), retenir (l'essentiel à retenir), methode (une méthode ou des étapes), attention (une erreur fréquente, un piège) ;",
    "- qcm : une question à choix, une ou plusieurs réponses justes, avec une courte explication ;",
    "- trous : un texte à compléter, les mots à trouver entre astérisques ;",
    "- reponse_libre : une question à laquelle l'élève répond par écrit (courte ou longue).",
    "Règles :",
    "- Reprends fidèlement le contenu de l'enseignant : n'invente ni fait, ni chiffre, ni exemple. Ne résume pas : garde tout le cours.",
    "- Transforme les exercices du document en qcm, trous ou reponse_libre selon leur nature ; un exercice qui demande un dessin, un schéma ou un calcul long devient une reponse_libre.",
    "- Mets les définitions, les règles à retenir, les méthodes et les mises en garde du document dans des encadrés.",
    "- Pour un qcm, ne marque juste une réponse que si le document la donne, ou si elle est certaine ; sinon fais une reponse_libre.",
    "- Pas de mise en forme Markdown dans les textes (ni **, ni #) ; les formules restent en texte simple.",
    `- Langue du cours : ${langue === "AR" ? "arabe" : "français"}. Écris dans la langue du document, sans le traduire.`,
    "- Remplis tous les champs de chaque bloc : ceux qui ne concernent pas son type sont vides (\"\", [], 0, « aucune », « longue »).",
  ].join("\n");
}

/** Paragraphes (lignes « - » = liste) → document du bloc texte. */
export function docDeParagraphes(paragraphes: string[]): { type: "doc"; content: NoeudTexte[] } {
  const content: NoeudTexte[] = [];
  let liste: NoeudTexte | null = null;
  for (const brut of paragraphes) {
    const ligne = brut.replace(/\*\*/g, "").trim();
    if (!ligne) continue;
    const element = /^[-•]\s+/.exec(ligne);
    if (element) {
      if (!liste) content.push((liste = { type: "bulletList", content: [] }));
      liste.content!.push({ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: ligne.slice(element[0].length).slice(0, 20000) }] }] });
    } else {
      liste = null;
      content.push({ type: "paragraph", content: [{ type: "text", text: ligne.slice(0, 20000) }] });
    }
  }
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

/** Un bloc rendu par le modèle → bloc du studio (ou null s'il est vide). */
function versBloc(b: BlocIa, id: string): BlocCours | null {
  const coupe = (s: string, n: number) => s.trim().slice(0, n);
  switch (b.type) {
    case "titre":
      return b.titre.trim() ? { id, type: "titre", version: 1, props: { texte: coupe(b.titre, 200), niveau: b.niveau === 1 || b.niveau === 3 ? b.niveau : 2 } } : null;
    case "texte":
      return b.paragraphes.some((p) => p.trim()) ? { id, type: "texte", version: 1, props: { doc: docDeParagraphes(b.paragraphes) } } : null;
    case "encadre":
      return b.paragraphes.some((p) => p.trim()) ? { id, type: "encadre", version: 1, props: { sorte: b.sorte === "aucune" ? "retenir" : b.sorte, titre: coupe(b.titre, 160), doc: docDeParagraphes(b.paragraphes) } } : null;
    case "separateur":
      return { id, type: "separateur", version: 1, props: {} };
    case "qcm": {
      const choix = b.choix.filter((c) => c.texte.trim()).slice(0, 8).map((c, i) => ({ id: String.fromCharCode(97 + i), texte: coupe(c.texte, 300), correct: c.correct }));
      if (!b.question.trim() || choix.length < 2 || !choix.some((c) => c.correct)) {
        // QCM inutilisable : la question reste, en réponse libre.
        return b.question.trim() ? { id, type: "reponse-libre", version: 1, props: { consigne: coupe(b.question, 2000), format: "courte", bareme: 1 } } : null;
      }
      return { id, type: "qcm", version: 1, props: { question: coupe(b.question, 1000), choix, melanger: false, explication: coupe(b.explication, 1000) } };
    }
    case "trous":
      return /\*[^*\n]+\*/.test(b.texte_a_trous) ? { id, type: "trous", version: 1, props: { texte: coupe(b.texte_a_trous, 4000), majuscules: false, accents: false } } : null;
    case "reponse_libre":
      return b.question.trim() ? { id, type: "reponse-libre", version: 1, props: { consigne: coupe(b.question, 2000), format: b.format, bareme: 1 } } : null;
  }
}

/** La réponse du modèle → titre et contenu du cours ; les blocs refusés par leur schéma sont écartés. */
export function versCours(sortie: SortieIa, alea: () => number = Math.random): { titre: string; contenu: ContenuCours; ecartes: number } {
  const ids = new Set<string>();
  const blocs: BlocCours[] = [];
  let ecartes = 0;
  for (const b of sortie.blocs.slice(0, 400)) {
    const id = idDeBloc(ids, alea);
    const bloc = versBloc(b, id);
    if (!bloc) continue;
    if (!validerContenu([bloc]).ok) {
      ecartes++;
      continue;
    }
    ids.add(id);
    blocs.push(bloc);
  }
  return { titre: sortie.titre.replace(/\s+/g, " ").trim().slice(0, TITRE_MAX), contenu: blocs, ecartes };
}

export const schemaImport = z.object({
  matiereId: z.string().min(1).max(64),
  niveauId: z.string().max(64).nullable(),
  langue: z.enum(["FR", "AR"]),
  chemin: z.string().min(1).max(240),
});
