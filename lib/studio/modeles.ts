// Modèles de départ d'un cours (écran « Nouveau cours »). Les textes sont des
// clés de traduction (studio.modeles.<cle>…), remplies dans la langue du cours.
import type { ContenuCours } from "./types";

export const MODELES = ["seance", "exercices"] as const;
export type Modele = (typeof MODELES)[number];

type Traduire = (cle: string) => string;

const paragraphe = (texte: string) => ({ doc: { type: "doc", content: [{ type: "paragraph", content: texte ? [{ type: "text", text: texte }] : undefined }] } });

/** Contenu d'un modèle, ses textes traduits par `t` (espace « studio.modeles »). */
export function contenuDuModele(modele: Modele, t: Traduire): ContenuCours {
  const blocs =
    modele === "seance"
      ? [
          { type: "titre", props: { texte: t("seance.objectifs"), niveau: 2 } },
          { type: "texte", props: paragraphe(t("seance.objectifsTexte")) },
          { type: "titre", props: { texte: t("seance.activite"), niveau: 2 } },
          { type: "texte", props: paragraphe("") },
          { type: "separateur", props: {} },
          { type: "encadre", props: { sorte: "retenir", titre: t("seance.bilan"), ...paragraphe("") } },
        ]
      : [
          { type: "titre", props: { texte: t("exercices.consignes"), niveau: 2 } },
          { type: "texte", props: paragraphe(t("exercices.consignesTexte")) },
          { type: "titre", props: { texte: t("exercices.exercice"), niveau: 3 } },
          { type: "qcm", props: { question: "", choix: [{ id: "a", texte: "", correct: true }, { id: "b", texte: "", correct: false }], melanger: false, explication: "" } },
          { type: "titre", props: { texte: t("exercices.exercice2"), niveau: 3 } },
          { type: "reponse-libre", props: { consigne: "", format: "longue", bareme: 1 } },
        ];
  return blocs.map((b, i) => ({ id: `m${i + 1}`, version: 1, ...b }));
}
