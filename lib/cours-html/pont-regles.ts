// Ce que le lecteur fait d'une demande venue d'une page de la bibliothèque
// (voir pont.ts), sans réseau ni React : testé dans tests/cours-html-pont.test.ts.
import { z } from "zod";
import { COEQUIPIERS_MAX, schemaReponse, type ReponseBibliotheque } from "@/lib/studio/blocs/bibliotheque/schema";

/** Préfixe des réponses rédigées sauvegardées par position (`[data-reponse]`, voir injecterScriptProgression). */
const PREFIXE_REPONSE_LIBRE = "reponse-";

export type RefusPont = "ferme" | "invalide" | "inconnu";

export type EffetDemande =
  | { type: "enregistrer"; reponse: ReponseBibliotheque }
  | { type: "deposer"; reponse: ReponseBibliotheque; fichier: Blob | null; nomFichier: string; coequipiers: string[] }
  | { type: "tuteur"; demande: { question: string; enonce: string; code: string } | null }
  | { type: "refus"; status: number; raison: RefusPont };

const schemaProgression = z.object({ exerciceId: z.string().min(1).max(160), code: z.string().max(20000) });
const schemaAvis = z.object({ avis: z.enum(["POSITIF", "NEGATIF"]) });
const schemaDifficulte = z.object({ partie: z.string().min(1).max(160), actif: z.boolean() });
const schemaTravail = z.array(z.object({ exercice: z.string().max(160), code: z.string().max(20000) })).max(300);
const schemaTuteur = z.object({ question: z.string().max(2000), enonce: z.string().max(20000).default(""), code: z.string().max(40000).default("") });
const schemaIds = z.array(z.string().min(1).max(64)).max(COEQUIPIERS_MAX);

const refus = (status: number, raison: RefusPont): EffetDemande => ({ type: "refus", status, raison });

/** Réponse actuelle du bloc, bien formée (ou vide). */
export function lireReponsePage(valeur: unknown): ReponseBibliotheque {
  const lecture = schemaReponse.safeParse(valeur ?? {});
  return lecture.success ? lecture.data : {};
}

function jsonDe(valeur: unknown): unknown {
  if (typeof valeur !== "string") return undefined;
  try {
    return JSON.parse(valeur);
  } catch {
    return undefined;
  }
}

/** Traduit une demande de la page en réponse à enregistrer ou en dépôt ; `modifiable` faux : la copie est rendue ou fermée. */
export function appliquerDemande(actuelle: ReponseBibliotheque, demande: { chemin: unknown; donnees: unknown }, modifiable: boolean): EffetDemande {
  if (typeof demande.chemin !== "string") return refus(400, "inconnu");
  const d = demande.donnees && typeof demande.donnees === "object" ? (demande.donnees as Record<string, unknown>) : {};
  const avecExercices = (exercices: Record<string, string>): ReponseBibliotheque => (Object.keys(exercices).length > 300 ? actuelle : { ...actuelle, exercices });

  switch (demande.chemin) {
    case "/api/progression": {
      if (!modifiable) return refus(403, "ferme");
      const p = schemaProgression.safeParse(d);
      if (!p.success) return refus(400, "invalide");
      return { type: "enregistrer", reponse: avecExercices({ ...actuelle.exercices, [p.data.exerciceId]: p.data.code }) };
    }
    case "/api/cours-feedback": {
      if (!modifiable) return refus(403, "ferme");
      const p = schemaAvis.safeParse(d);
      if (!p.success) return refus(400, "invalide");
      return { type: "enregistrer", reponse: { ...actuelle, avis: p.data.avis } };
    }
    case "/api/cartabo/difficulte": {
      if (!modifiable) return refus(403, "ferme");
      const p = schemaDifficulte.safeParse(d);
      if (!p.success) return refus(400, "invalide");
      const autres = (actuelle.difficultes ?? []).filter((x) => x !== p.data.partie);
      const difficultes = p.data.actif ? [...autres, p.data.partie].slice(-100) : autres;
      return { type: "enregistrer", reponse: { ...actuelle, difficultes } };
    }
    case "/api/comptes-rendus": {
      if (!modifiable) return refus(403, "ferme");
      const travail = d.travail === undefined ? [] : schemaTravail.safeParse(jsonDe(d.travail));
      const ids = d.camaradesIds === undefined ? { success: true as const, data: [] as string[] } : schemaIds.safeParse(jsonDe(d.camaradesIds));
      if ((!Array.isArray(travail) && !travail.success) || !ids.success) return refus(400, "invalide");
      const lignes = Array.isArray(travail) ? travail : travail.data;
      // Comme Nadtech : les réponses rédigées partent avec leur libellé, à la place de leur sauvegarde par position.
      let exercices = { ...(actuelle.exercices ?? {}) };
      if (lignes.length) {
        exercices = Object.fromEntries(Object.entries(exercices).filter(([cle]) => !cle.startsWith(PREFIXE_REPONSE_LIBRE)));
        const vus = new Map<string, number>();
        for (const l of lignes) {
          const base = (l.exercice.trim() || "Réponse").slice(0, 140);
          const n = (vus.get(base) ?? 0) + 1;
          vus.set(base, n);
          exercices[n === 1 ? base : `${base} (${n})`] = l.code;
        }
      }
      const fichier = typeof Blob !== "undefined" && d.fichier instanceof Blob && d.fichier.size > 0 ? d.fichier : null;
      const nomFichier = fichier && "name" in fichier && typeof fichier.name === "string" ? fichier.name : "compte-rendu";
      return { type: "deposer", reponse: avecExercices(exercices), fichier, nomFichier, coequipiers: Array.from(new Set(ids.data)) };
    }
    case "/api/tuteur-ia": {
      // Sans corps (GET) : nombre de questions restantes ; avec : une question. Permis même copie rendue.
      if (demande.donnees == null) return { type: "tuteur", demande: null };
      const p = schemaTuteur.safeParse(d);
      if (!p.success) return refus(400, "invalide");
      return { type: "tuteur", demande: p.data };
    }
    default:
      return refus(404, "inconnu");
  }
}
